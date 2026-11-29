import json
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy import desc
from sqlalchemy.orm import Session

from .compliance_engine import compute_complaint_severity, evaluate_lmpc_rules
from .config import settings
from .db import get_db, init_db
from .ml.paddle_ocr_extractor import (
    PaddleOcrPackageExtractor,
    map_ocr_lines_to_lmpc_fields,
)
from .ml.tf_detector import TensorFlowLabelInspector
from .models import (
    AnalysisRow,
    AuditEventRow,
    ConsumerComplaintRow,
    RuleSetVersionRow,
    SmartNotificationRow,
)
from .storage import build_storage_client

storage_client = build_storage_client()
tf_inspector = TensorFlowLabelInspector(settings.tf_model_path)
paddle_extractor = PaddleOcrPackageExtractor(use_gpu=settings.paddle_use_gpu)


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10].upper()}"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    try:
        storage_client.ensure_bucket()
    except Exception as exc:
        print(f"Object storage initialization deferred: {exc}")
    yield


app = FastAPI(
    title="LabelSure Compliance & Enforcement API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.allowed_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ReviewPayload(BaseModel):
    resultId: str
    decision: str
    note: str
    actor: str = "Legal Metrology Inspector"


class ComplaintStatusPayload(BaseModel):
    role: str
    status: str
    resolutionNote: str | None = None
    assignedOfficer: str | None = None


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "service": "labelsure-fastapi",
        "ml": ["tensorflow", "paddleocr"],
        "storage": settings.storage_provider,
        "database": "postgresql",
    }


@app.get("/api/config")
def get_config() -> dict[str, str]:
    return {"mapsApiKey": settings.google_maps_api_key}


@app.get("/api/storage/objects/{object_key:path}")
def fetch_storage_object(object_key: str) -> Response:
    try:
        data, content_type = storage_client.get_bytes(object_key)
        return Response(content=data, media_type=content_type)
    except Exception as exc:
        raise HTTPException(status_code=404, detail=f"Object not found: {exc}") from exc


@app.get("/api/analyses")
def list_analyses(db: Session = Depends(get_db)) -> dict[str, list[dict[str, Any]]]:
    rows = db.query(AnalysisRow).order_by(desc(AnalysisRow.created_at)).all()
    return {
        "analyses": [
            {
                "analysisId": r.analysis_id,
                "createdAt": r.created_at.isoformat(),
                "role": r.role,
                "ruleSetVersionId": r.rule_set_version_id,
                "productContext": r.product_context,
                "overallStatus": r.overall_status,
                "summary": r.summary,
                "images": r.images,
                "extractedFields": r.extracted_fields,
                "ruleResults": r.rule_results,
                "qrCrossVerification": r.qr_cross_verification,
                "auditTrail": r.audit_trail,
            }
            for r in rows
        ]
    }


@app.post("/api/analyses")
async def create_analysis(
    images: list[UploadFile] = File(...),
    productNameHint: str = Form(""),
    category: str = Form("packaged_food"),
    origin: str = Form("domestic"),
    role: str = Form("inspector"),
    location: str = Form("{}"),
    sides: str = Form("[]"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if not images:
        raise HTTPException(status_code=400, detail="At least one package image is required.")

    try:
        loc_obj = json.loads(location) if location else {}
    except json.JSONDecodeError:
        loc_obj = {}

    try:
        side_list = json.loads(sides) if sides else []
    except json.JSONDecodeError:
        side_list = []

    analysis_id = new_id("ANL")
    stored_images: list[dict[str, Any]] = []
    merged_fields: list[dict[str, Any]] = []
    tf_assessments: list[dict[str, Any]] = []

    for idx, upload_file in enumerate(images[:6]):
        raw_bytes = await upload_file.read()
        if len(raw_bytes) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail=f"{upload_file.filename} exceeds 10 MB limit.")

        side = side_list[idx] if idx < len(side_list) else ("front" if idx == 0 else "back")
        image_id = new_id("IMG")
        ext = (upload_file.filename or "jpg").split(".")[-1].lower()
        object_key = f"inspections/{analysis_id}/{image_id}.{ext}"
        data_url = storage_client.put_bytes(
            object_key,
            raw_bytes,
            upload_file.content_type or "image/jpeg",
        )

        # 1) TensorFlow quality + tamper risk inference
        tf_res = tf_inspector.assess_image(raw_bytes)
        tf_assessments.append(
            {
                "imageId": image_id,
                "readabilityScore": tf_res.readability_score,
                "glareOrBlurRisk": tf_res.glare_or_blur_risk,
                "tamperStickerRisk": tf_res.tamper_sticker_risk,
                "vegMarkPrediction": tf_res.veg_mark_prediction,
                "modelSource": tf_res.model_source,
            }
        )

        # 2) PaddleOCR multilingual extraction + LMPC mapping
        raw_ocr, ocr_lines, avg_conf, langs = paddle_extractor.extract_image(raw_bytes)
        extracted = map_ocr_lines_to_lmpc_fields(
            ocr_lines,
            image_id=image_id,
            side=side,
            tf_readability=tf_res.readability_score,
        )
        merged_fields.extend(extracted)

        stored_images.append(
            {
                "imageId": image_id,
                "side": side,
                "fileName": upload_file.filename or f"{image_id}.jpg",
                "mimeType": upload_file.content_type or "image/jpeg",
                "sizeBytes": len(raw_bytes),
                "dataUrl": data_url,
                "objectKey": object_key,
                "rawOcrText": raw_ocr,
                "detectedLanguages": langs,
                "overallImageConfidence": avg_conf,
            }
        )

    evaluation = evaluate_lmpc_rules(merged_fields, origin=origin, category=category)
    active_rule_set = (
        db.query(RuleSetVersionRow).filter(RuleSetVersionRow.status == "active").first()
    )
    version_id = active_rule_set.version_id if active_rule_set else "LMPC-2011-v1.2.0"

    product_context = {
        "productNameHint": productNameHint,
        "category": category,
        "origin": origin,
        "location": loc_obj or None,
    }

    row = AnalysisRow(
        analysis_id=analysis_id,
        role=role,
        rule_set_version_id=version_id,
        product_name_hint=productNameHint or None,
        category=category,
        origin=origin,
        city=loc_obj.get("city"),
        state=loc_obj.get("state"),
        lat=loc_obj.get("lat"),
        lng=loc_obj.get("lng"),
        product_context=product_context,
        overall_status=evaluation["overallStatus"],
        summary=evaluation["summary"],
        images=stored_images,
        extracted_fields=merged_fields,
        rule_results=evaluation["ruleResults"],
        qr_cross_verification={"status": "not_provided", "discrepancies": []},
        ml_telemetry={"tensorflow": tf_assessments},
        audit_trail=[],
    )
    db.add(row)

    new_notifications: list[dict[str, Any]] = []
    if evaluation["overallStatus"] in ("FAIL", "UNVERIFIED"):
        ntf = SmartNotificationRow(
            notification_id=new_id("NTF"),
            type="violation_alert" if evaluation["overallStatus"] == "FAIL" else "unverified_review",
            severity="critical" if evaluation["overallStatus"] == "FAIL" else "warning",
            title=f"{evaluation['overallStatus']}: {productNameHint or analysis_id}",
            message=f"Compliance check flagged {evaluation['summary']['failed']} failed and {evaluation['summary']['unverified']} unverified rule(s).",
            city=loc_obj.get("city"),
            state=loc_obj.get("state"),
            target_tab="inspect",
            target_id=analysis_id,
            read=False,
        )
        db.add(ntf)
        new_notifications.append(
            {
                "notificationId": ntf.notification_id,
                "title": ntf.title,
                "severity": ntf.severity,
            }
        )

    db.commit()
    db.refresh(row)

    return {
        "analysis": {
            "analysisId": row.analysis_id,
            "createdAt": row.created_at.isoformat(),
            "role": row.role,
            "ruleSetVersionId": row.rule_set_version_id,
            "productContext": row.product_context,
            "overallStatus": row.overall_status,
            "summary": row.summary,
            "images": row.images,
            "extractedFields": row.extracted_fields,
            "ruleResults": row.rule_results,
            "qrCrossVerification": row.qr_cross_verification,
            "auditTrail": row.audit_trail,
        },
        "newNotifications": new_notifications,
    }


@app.get("/api/complaints")
def list_complaints(db: Session = Depends(get_db)) -> dict[str, list[dict[str, Any]]]:
    rows = (
        db.query(ConsumerComplaintRow)
        .order_by(desc(ConsumerComplaintRow.created_at))
        .all()
    )
    return {
        "complaints": [
            {
                "complaintId": r.complaint_id,
                "createdAt": r.created_at.isoformat(),
                "updatedAt": r.updated_at.isoformat(),
                "productName": r.product_name,
                "brandOrSeller": r.brand_or_seller,
                "category": r.category,
                "issueType": r.issue_type,
                "description": r.description,
                "printedMrp": float(r.printed_mrp) if r.printed_mrp is not None else None,
                "chargedPrice": float(r.charged_price) if r.charged_price is not None else None,
                "overchargeAmount": float(r.overcharge_amount) if r.overcharge_amount is not None else None,
                "reporterName": r.reporter_name,
                "reporterContact": r.reporter_contact,
                "location": r.location,
                "evidenceDataUrl": (
                    f"/api/storage/objects/{r.evidence_object_key}"
                    if r.evidence_object_key
                    else None
                ),
                "linkedAnalysisId": r.linked_analysis_id,
                "severity": r.severity,
                "status": r.status,
                "assignedOfficer": r.assigned_officer,
                "resolutionNote": r.resolution_note,
            }
            for r in rows
        ]
    }


@app.post("/api/complaints")
async def create_complaint(
    request: Request,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    content_type = request.headers.get("content-type", "")
    evidence_key: str | None = None

    if "multipart/form-data" in content_type:
        form = await request.form()
        product_name = str(form.get("productName", "")).strip()
        brand_or_seller = str(form.get("brandOrSeller", "")).strip()
        category = str(form.get("category", "packaged_food"))
        issue_type = str(form.get("issueType", "overcharging_mrp"))
        description = str(form.get("description", "")).strip()
        printed_mrp_raw = form.get("printedMrp")
        charged_raw = form.get("chargedPrice")
        reporter_name = str(form.get("reporterName", "Anonymous Consumer")) or "Anonymous Consumer"
        reporter_contact = str(form.get("reporterContact", "")) or None
        location_raw = str(form.get("location", "{}"))
        linked_id = str(form.get("linkedAnalysisId", "")) or None
        evidence_upload = form.get("evidence")
        loc_obj = json.loads(location_raw) if location_raw else {}
    else:
        body = await request.json()
        product_name = str(body.get("productName", "")).strip()
        brand_or_seller = str(body.get("brandOrSeller", "")).strip()
        category = str(body.get("category", "packaged_food"))
        issue_type = str(body.get("issueType", "overcharging_mrp"))
        description = str(body.get("description", "")).strip()
        printed_mrp_raw = body.get("printedMrp")
        charged_raw = body.get("chargedPrice")
        reporter_name = str(body.get("reporterName", "Anonymous Consumer")) or "Anonymous Consumer"
        reporter_contact = body.get("reporterContact")
        loc_obj = body.get("location") or {}
        linked_id = body.get("linkedAnalysisId")
        evidence_upload = None

    if not product_name or not brand_or_seller or not description:
        raise HTTPException(
            status_code=400,
            detail="Product name, retailer/brand, and issue description are required.",
        )

    printed_mrp = float(printed_mrp_raw) if printed_mrp_raw not in (None, "") else None
    charged_price = float(charged_raw) if charged_raw not in (None, "") else None
    severity, overcharge = compute_complaint_severity(issue_type, printed_mrp, charged_price)

    complaint_id = new_id("CMP")
    if isinstance(evidence_upload, UploadFile) and evidence_upload.filename:
        raw_ev = await evidence_upload.read()
        ext = evidence_upload.filename.split(".")[-1].lower()
        evidence_key = f"complaints/{complaint_id}/evidence.{ext}"
        storage_client.put_bytes(
            evidence_key,
            raw_ev,
            evidence_upload.content_type or "image/jpeg",
        )

    city = str(loc_obj.get("city", "Indore"))
    state = str(loc_obj.get("state", "Madhya Pradesh"))

    row = ConsumerComplaintRow(
        complaint_id=complaint_id,
        product_name=product_name,
        brand_or_seller=brand_or_seller,
        category=category,
        issue_type=issue_type,
        description=description,
        printed_mrp=printed_mrp,
        charged_price=charged_price,
        overcharge_amount=overcharge,
        reporter_name=reporter_name,
        reporter_contact=reporter_contact,
        location=loc_obj,
        city=city,
        state=state,
        evidence_object_key=evidence_key,
        linked_analysis_id=linked_id,
        severity=severity,
        status="submitted",
        assigned_officer=f"{city} Legal Metrology Desk",
    )
    db.add(row)

    ntf = SmartNotificationRow(
        notification_id=new_id("NTF"),
        type="consumer_complaint",
        severity="critical" if severity == "critical" else "warning",
        title=f"Consumer Ticket: {product_name}",
        message=f"Ticket {complaint_id} filed in {city}, {state} ({issue_type}).",
        city=city,
        state=state,
        target_tab="complaints",
        target_id=complaint_id,
        read=False,
    )
    db.add(ntf)
    db.commit()
    db.refresh(row)

    return {
        "complaint": {
            "complaintId": row.complaint_id,
            "createdAt": row.created_at.isoformat(),
            "updatedAt": row.updated_at.isoformat(),
            "productName": row.product_name,
            "brandOrSeller": row.brand_or_seller,
            "category": row.category,
            "issueType": row.issue_type,
            "description": row.description,
            "printedMrp": printed_mrp,
            "chargedPrice": charged_price,
            "overchargeAmount": overcharge,
            "reporterName": row.reporter_name,
            "reporterContact": row.reporter_contact,
            "location": row.location,
            "evidenceDataUrl": f"/api/storage/objects/{evidence_key}" if evidence_key else None,
            "linkedAnalysisId": row.linked_analysis_id,
            "severity": row.severity,
            "status": row.status,
            "assignedOfficer": row.assigned_officer,
            "resolutionNote": row.resolution_note,
        }
    }


@app.post("/api/complaints/{complaint_id}/status")
def update_complaint_status(
    complaint_id: str,
    payload: ComplaintStatusPayload,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if payload.role not in ("inspector", "maintainer"):
        raise HTTPException(
            status_code=401,
            detail="Only Legal Metrology Inspectors or Rule Maintainers can triage tickets.",
        )

    row = (
        db.query(ConsumerComplaintRow)
        .filter(ConsumerComplaintRow.complaint_id == complaint_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Complaint ticket not found.")

    row.status = payload.status
    row.updated_at = datetime.now(timezone.utc)
    if payload.resolutionNote:
        row.resolution_note = payload.resolutionNote.strip()
    if payload.assignedOfficer:
        row.assigned_officer = payload.assignedOfficer.strip()

    db.add(
        AuditEventRow(
            event_id=new_id("EVT"),
            actor=payload.role,
            role=payload.role,
            action="COMPLAINT_STATUS_UPDATED",
            target=complaint_id,
            outcome="success",
            details=f"Updated ticket {complaint_id} status to {payload.status}.",
        )
    )
    db.commit()
    db.refresh(row)

    return {
        "complaint": {
            "complaintId": row.complaint_id,
            "status": row.status,
            "resolutionNote": row.resolution_note,
            "assignedOfficer": row.assigned_officer,
            "updatedAt": row.updated_at.isoformat(),
        }
    }


@app.get("/api/notifications")
def list_notifications(db: Session = Depends(get_db)) -> dict[str, list[dict[str, Any]]]:
    rows = (
        db.query(SmartNotificationRow)
        .order_by(desc(SmartNotificationRow.created_at))
        .all()
    )
    return {
        "notifications": [
            {
                "notificationId": r.notification_id,
                "createdAt": r.created_at.isoformat(),
                "type": r.type,
                "severity": r.severity,
                "title": r.title,
                "message": r.message,
                "city": r.city,
                "state": r.state,
                "targetTab": r.target_tab,
                "targetId": r.target_id,
                "read": r.read,
            }
            for r in rows
        ]
    }


@app.post("/api/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    row = (
        db.query(SmartNotificationRow)
        .filter(SmartNotificationRow.notification_id == notification_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Notification not found.")
    row.read = True
    db.commit()
    return {"notification": {"notificationId": row.notification_id, "read": True}}


@app.post("/api/notifications/read-all")
def mark_all_read(db: Session = Depends(get_db)) -> dict[str, Any]:
    rows = db.query(SmartNotificationRow).all()
    for row in rows:
        row.read = True
    db.commit()
    return {"updated": len(rows)}


@app.delete("/api/analyses/{analysis_id}")
def delete_analysis(analysis_id: str, db: Session = Depends(get_db)) -> dict[str, bool]:
    row = db.query(AnalysisRow).filter(AnalysisRow.analysis_id == analysis_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Analysis record not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@app.post("/api/analyses/{analysis_id}/review")
def review_analysis_finding(
    analysis_id: str,
    payload: ReviewPayload,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    row = db.query(AnalysisRow).filter(AnalysisRow.analysis_id == analysis_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Analysis record not found.")

    results = list(row.rule_results or [])
    updated = False
    for r in results:
        if r.get("ruleId") == payload.resultId or r.get("resultId") == payload.resultId:
            r["status"] = payload.decision
            r["humanReviewed"] = True
            r["reviewNote"] = payload.note
            r["reviewedBy"] = payload.actor
            updated = True
            break
    if not updated:
        raise HTTPException(status_code=404, detail="Rule result not found.")

    fail_count = sum(1 for r in results if r.get("status") == "FAIL")
    unverified_count = sum(1 for r in results if r.get("status") == "UNVERIFIED")
    pass_count = sum(1 for r in results if r.get("status") == "PASS")
    row.rule_results = results
    row.overall_status = "FAIL" if fail_count > 0 else "UNVERIFIED" if unverified_count > 0 else "PASS"
    row.summary = {
        "total": len(results),
        "passed": pass_count,
        "failed": fail_count,
        "unverified": unverified_count,
    }
    db.commit()
    db.refresh(row)

    return {
        "analysis": {
            "analysisId": row.analysis_id,
            "createdAt": row.created_at.isoformat(),
            "role": row.role,
            "ruleSetVersionId": row.rule_set_version_id,
            "productContext": row.product_context,
            "overallStatus": row.overall_status,
            "summary": row.summary,
            "images": row.images,
            "extractedFields": row.extracted_fields,
            "ruleResults": row.rule_results,
            "qrCrossVerification": row.qr_cross_verification,
            "auditTrail": row.audit_trail,
        }
    }


@app.get("/api/rules")
def list_rule_versions(db: Session = Depends(get_db)) -> dict[str, Any]:
    versions = (
        db.query(RuleSetVersionRow)
        .order_by(desc(RuleSetVersionRow.created_at))
        .all()
    )
    events = db.query(AuditEventRow).order_by(desc(AuditEventRow.timestamp)).limit(100).all()
    return {
        "ruleSetVersions": [
            {
                "versionId": v.version_id,
                "name": v.name,
                "status": v.status,
                "createdAt": v.created_at.isoformat(),
                "publishedAt": v.published_at.isoformat() if v.published_at else None,
                "publishedBy": v.published_by,
                "sourceCitation": v.source_citation,
                "rules": v.rules,
            }
            for v in versions
        ],
        "auditEvents": [
            {
                "eventId": e.event_id,
                "timestamp": e.timestamp.isoformat(),
                "actor": e.actor,
                "role": e.role,
                "action": e.action,
                "target": e.target,
                "outcome": e.outcome,
                "details": e.details,
            }
            for e in events
        ],
    }


@app.post("/api/rules/draft")
async def save_rule_draft(request: Request, db: Session = Depends(get_db)) -> dict[str, Any]:
    body = await request.json()
    if body.get("role") != "maintainer":
        raise HTTPException(status_code=401, detail="Only Rule Maintainer / Admin can edit rules.")

    version_id = str(body.get("versionId", "")).strip()
    name = str(body.get("name", "")).strip()
    if not version_id or not name:
        raise HTTPException(status_code=400, detail="versionId and name are required.")

    existing = (
        db.query(RuleSetVersionRow)
        .filter(RuleSetVersionRow.version_id == version_id)
        .first()
    )
    if existing:
        existing.name = name
        existing.rules = body.get("rules") or []
    else:
        db.add(
            RuleSetVersionRow(
                version_id=version_id,
                name=name,
                status="draft",
                published_by="Rule Maintainer / Admin",
                source_citation=str(body.get("sourceCitation", "LMPC Rules, 2011")),
                rules=body.get("rules") or [],
            )
        )
    db.commit()
    return list_rule_versions(db)


@app.post("/api/rules/publish")
async def publish_rule_version(request: Request, db: Session = Depends(get_db)) -> dict[str, Any]:
    body = await request.json()
    if body.get("role") != "maintainer":
        raise HTTPException(status_code=401, detail="Only Rule Maintainer / Admin can publish rules.")

    version_id = str(body.get("versionId", "")).strip()
    target = (
        db.query(RuleSetVersionRow)
        .filter(RuleSetVersionRow.version_id == version_id)
        .first()
    )
    if not target:
        raise HTTPException(status_code=404, detail="Target rule version not found.")

    for v in db.query(RuleSetVersionRow).all():
        if v.status == "active":
            v.status = "archived"
    target.status = "active"
    target.published_at = datetime.now(timezone.utc)
    db.commit()
    return list_rule_versions(db)


DATASET_FILE = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", ".data", "openfoodfacts-india.json")
)


def load_dataset_catalog() -> list[dict[str, Any]]:
    if not os.path.isfile(DATASET_FILE):
        return []
    try:
        with open(DATASET_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except Exception:
        return []


def compute_dataset_summary(products: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "totalProducts": len(products),
        "sourceDataset": "openfoodfacts/product-database (India Subset)",
        "sourceUrl": "https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet?download=true",
        "foodCount": sum(1 for p in products if p.get("sourceSplit") == "food.parquet"),
        "beautyCount": sum(1 for p in products if p.get("sourceSplit") == "beauty.parquet"),
        "domesticCount": sum(1 for p in products if p.get("origin") == "domestic"),
        "importedCount": sum(1 for p in products if p.get("origin") == "imported"),
    }


@app.get("/api/dataset/summary")
def get_dataset_summary() -> dict[str, Any]:
    catalog = load_dataset_catalog()
    return compute_dataset_summary(catalog)


@app.get("/api/dataset/products")
def list_dataset_products(
    q: str = "",
    category: str = "all",
    origin: str = "all",
    limit: int = 24,
    offset: int = 0,
) -> dict[str, Any]:
    catalog = load_dataset_catalog()
    query_str = q.strip().lower()

    filtered = []
    for p in catalog:
        if category and category != "all" and p.get("category") != category:
            continue
        if origin and origin != "all" and p.get("origin") != origin:
            continue
        if query_str:
            p_name = str(p.get("productName", "")).lower()
            p_brand = str(p.get("brands", "")).lower()
            p_code = str(p.get("code", "")).lower()
            p_cats = str(p.get("categoriesText", "")).lower()
            if (
                query_str not in p_name
                and query_str not in p_brand
                and query_str not in p_code
                and query_str not in p_cats
            ):
                continue
        filtered.append(p)

    safe_offset = max(0, offset)
    safe_limit = min(100, max(1, limit))
    sliced = filtered[safe_offset : safe_offset + safe_limit]

    return {
        "products": sliced,
        "total": len(filtered),
        "summary": compute_dataset_summary(catalog),
    }


@app.get("/api/dataset/products/{code}")
def get_dataset_product_by_code(code: str) -> dict[str, Any]:
    catalog = load_dataset_catalog()
    clean_code = code.strip()
    target = next((p for p in catalog if str(p.get("code", "")).strip() == clean_code), None)
    if not target:
        raise HTTPException(status_code=404, detail="Product barcode not found in dataset.")
    return {"product": target}


@app.get("/api/dataset/image-proxy")
def proxy_dataset_image(url: str) -> Response:
    from urllib.parse import urlparse
    import urllib.request
    import re

    clean_url = url.strip()
    try:
        parsed = urlparse(clean_url)
    except Exception:
        raise HTTPException(status_code=400, detail="Malformed image URL.")

    if parsed.scheme != "https":
        raise HTTPException(status_code=400, detail="Only HTTPS image URLs are allowed.")
    if parsed.hostname != "images.openfoodfacts.org" or parsed.port or parsed.username:
        raise HTTPException(status_code=400, detail="Image host is outside Open Food Facts allowlist.")
    if ".." in parsed.path or not re.match(r"^/images/products/[0-9/]+/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp)$", parsed.path):
        raise HTTPException(status_code=400, detail="Image path does not match Open Food Facts imagery format.")

    req = urllib.request.Request(
        clean_url,
        headers={"User-Agent": "LabelSure/1.0 (compliance-inspection)"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as upstream:
            content_type = upstream.headers.get("Content-Type", "image/jpeg")
            data = upstream.read()
            return Response(
                content=data,
                media_type=content_type,
                headers={"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"},
            )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to retrieve image: {exc}")


# Serve compiled React frontend if bundled into ./static inside Docker image
STATIC_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "static"))
if os.path.isdir(STATIC_DIR):
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="frontend")
