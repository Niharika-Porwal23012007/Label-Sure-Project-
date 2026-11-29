import math
import re
from typing import Any


def parse_mrp_value(raw: str | None) -> dict[str, Any]:
    if not raw or not raw.strip():
        return {"valid": False, "amount": None, "has_inclusive_phrase": False}
    text = raw.strip()
    m = re.search(r"(?:₹|Rs\.?|INR|MRP|M\.R\.P\.?)\s*[:\-]?\s*(\d+(?:[.,]\d{1,2})?)", text, re.IGNORECASE)
    if not m:
        m = re.search(r"(\d+(?:\.\d{1,2})?)", text)
    if not m:
        return {"valid": False, "amount": None, "has_inclusive_phrase": False}
    amount = float(m.group(1).replace(",", ""))
    has_inclusive = bool(re.search(r"(?:incl\.?|inclusive)\s+of\s+all\s+tax", text, re.IGNORECASE))
    return {"valid": amount > 0, "amount": amount, "has_inclusive_phrase": has_inclusive}


def parse_net_quantity_si(raw: str | None) -> dict[str, Any]:
    if not raw or not raw.strip():
        return {"valid": False, "is_si": False, "unit": None, "value": None}
    m = re.search(r"(\d+(?:\.\d+)?)\s*(kg|g|gm|grams?|mg|ml|l|litre|liters?|लीटर|किग्रा|ग्राम|मिग्रा|मिली)\b", raw, re.IGNORECASE)
    if not m:
        return {"valid": False, "is_si": False, "unit": None, "value": None}
    return {
        "valid": True,
        "is_si": True,
        "value": float(m.group(1)),
        "unit": m.group(2).lower(),
    }


def compute_complaint_severity(
    issue_type: str,
    printed_mrp: float | None = None,
    charged_price: float | None = None,
) -> tuple[str, float | None]:
    overcharge = None
    if (
        printed_mrp is not None
        and charged_price is not None
        and printed_mrp > 0
        and charged_price > printed_mrp
    ):
        overcharge = round(charged_price - printed_mrp, 2)

    if issue_type in ("expired_or_tampered_date", "qr_mismatch"):
        return "critical", overcharge
    if issue_type == "overcharging_mrp":
        if overcharge is not None and overcharge >= 5:
            return "critical", overcharge
        return "high", overcharge
    if issue_type in ("missing_mrp", "missing_manufacturer", "wrong_net_quantity", "missing_fssai"):
        return "high", overcharge
    return "medium", overcharge


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def evaluate_lmpc_rules(
    fields: list[dict[str, Any]],
    origin: str,
    category: str,
) -> dict[str, Any]:
    by_key = {f["fieldKey"]: f for f in fields}
    results: list[dict[str, Any]] = []

    def check_field(rule_id: str, title: str, key: str, validator: str) -> None:
        f = by_key.get(key)
        if not f or not f.get("rawValue"):
            results.append(
                {
                    "ruleId": rule_id,
                    "title": title,
                    "status": "FAIL" if validator != "soft" else "UNVERIFIED",
                    "reason": f"Missing mandatory declaration for {key}.",
                    "confidence": 0.0,
                }
            )
            return

        if float(f.get("confidence", 0.0)) < 0.72:
            results.append(
                {
                    "ruleId": rule_id,
                    "title": title,
                    "status": "UNVERIFIED",
                    "reason": f"Low OCR/vision confidence ({f.get('confidence')}) requires inspector sign-off.",
                    "confidence": f.get("confidence", 0.0),
                }
            )
            return

        raw = str(f["rawValue"])
        if validator == "mrp":
            parsed = parse_mrp_value(raw)
            passed = parsed["valid"] and parsed["has_inclusive_phrase"]
            reason = (
                f"Valid MRP ₹{parsed['amount']} inclusive of all taxes."
                if passed
                else "MRP must include numeric value and 'inclusive of all taxes' phrase."
            )
        elif validator == "si_qty":
            parsed = parse_net_quantity_si(raw)
            passed = parsed["valid"] and parsed["is_si"]
            reason = (
                f"Valid SI net quantity ({parsed['value']} {parsed['unit']})."
                if passed
                else "Net quantity must use valid SI metric units (g, kg, ml, L)."
            )
        elif validator == "fssai":
            digits = re.search(r"\b\d{14}\b", raw)
            passed = bool(digits)
            reason = (
                f"Valid 14-digit FSSAI license {digits.group(0)}."
                if passed
                else "FSSAI license number must be a valid 14-digit registration number."
            )
        else:
            passed = True
            reason = f"Verified declaration: {raw[:80]}"

        results.append(
            {
                "ruleId": rule_id,
                "title": title,
                "status": "PASS" if passed else "FAIL",
                "reason": reason,
                "confidence": f.get("confidence", 1.0),
            }
        )

    check_field("LMPC-01", "Common / Generic Product Name", "product_name", "present")
    check_field("LMPC-02", "Net Quantity (SI Metric Units)", "net_quantity", "si_qty")
    check_field("LMPC-03", "Maximum Retail Price (MRP)", "mrp", "mrp")
    check_field("LMPC-04", "Date of Manufacture / Packing", "date_mfd", "present")
    check_field("LMPC-06", "Manufacturer / Packer Details", "manufacturer_details", "present")
    check_field("LMPC-07", "Consumer Care Contact Details", "consumer_care", "present")

    if origin == "imported":
        check_field("LMPC-08", "Country of Origin (Imported)", "country_of_origin", "present")
        check_field("LMPC-09", "Importer Name & Address", "importer_details", "present")

    if category in ("packaged_food", "beverages"):
        check_field("FSSAI-01", "FSSAI 14-Digit License Number", "fssai_license", "fssai")
        check_field("FSSAI-02", "Ingredients Declaration", "ingredients", "present")

    fail_count = sum(1 for r in results if r["status"] == "FAIL")
    unverified_count = sum(1 for r in results if r["status"] == "UNVERIFIED")
    pass_count = sum(1 for r in results if r["status"] == "PASS")
    overall = "FAIL" if fail_count > 0 else "UNVERIFIED" if unverified_count > 0 else "PASS"

    return {
        "overallStatus": overall,
        "summary": {
            "total": len(results),
            "passed": pass_count,
            "failed": fail_count,
            "unverified": unverified_count,
        },
        "ruleResults": results,
    }
