from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class RuleSetVersionRow(Base):
    __tablename__ = "rule_set_versions"

    version_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    published_by: Mapped[str] = mapped_column(String(128), nullable=False)
    source_citation: Mapped[str] = mapped_column(Text, nullable=False)
    rules: Mapped[list] = mapped_column(JSONB, nullable=False)


class AnalysisRow(Base):
    __tablename__ = "analyses"

    analysis_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    rule_set_version_id: Mapped[str] = mapped_column(String(64), nullable=False)
    product_name_hint: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    origin: Mapped[str] = mapped_column(String(32), nullable=False)
    city: Mapped[str | None] = mapped_column(String(128), nullable=True)
    state: Mapped[str | None] = mapped_column(String(128), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    product_context: Mapped[dict] = mapped_column(JSONB, nullable=False)
    overall_status: Mapped[str] = mapped_column(String(32), nullable=False)
    summary: Mapped[dict] = mapped_column(JSONB, nullable=False)
    images: Mapped[list] = mapped_column(JSONB, nullable=False)
    extracted_fields: Mapped[list] = mapped_column(JSONB, nullable=False)
    rule_results: Mapped[list] = mapped_column(JSONB, nullable=False)
    qr_cross_verification: Mapped[dict] = mapped_column(JSONB, nullable=False)
    ml_telemetry: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    audit_trail: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)


class ConsumerComplaintRow(Base):
    __tablename__ = "consumer_complaints"

    complaint_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    brand_or_seller: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    issue_type: Mapped[str] = mapped_column(String(64), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    printed_mrp: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)
    charged_price: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)
    overcharge_amount: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)
    reporter_name: Mapped[str] = mapped_column(String(128), nullable=False)
    reporter_contact: Mapped[str | None] = mapped_column(String(128), nullable=True)
    location: Mapped[dict] = mapped_column(JSONB, nullable=False)
    city: Mapped[str] = mapped_column(String(128), nullable=False)
    state: Mapped[str] = mapped_column(String(128), nullable=False)
    evidence_object_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    linked_analysis_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    severity: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    assigned_officer: Mapped[str | None] = mapped_column(String(255), nullable=True)
    resolution_note: Mapped[str | None] = mapped_column(Text, nullable=True)


class SmartNotificationRow(Base):
    __tablename__ = "smart_notifications"

    notification_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    type: Mapped[str] = mapped_column(String(64), nullable=False)
    severity: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str | None] = mapped_column(String(128), nullable=True)
    state: Mapped[str | None] = mapped_column(String(128), nullable=True)
    target_tab: Mapped[str] = mapped_column(String(32), nullable=False)
    target_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class AuditEventRow(Base):
    __tablename__ = "audit_events"

    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    actor: Mapped[str] = mapped_column(String(128), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(128), nullable=False)
    target: Mapped[str] = mapped_column(String(128), nullable=False)
    outcome: Mapped[str] = mapped_column(String(32), nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False)
