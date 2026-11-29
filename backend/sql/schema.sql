-- LabelSure PostgreSQL Schema (LMPC 2011 Compliance + Geo-Monitoring + Grievances)

CREATE TABLE IF NOT EXISTS rule_set_versions (
    version_id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL CHECK (status IN ('active', 'draft', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    published_at TIMESTAMPTZ NULL,
    published_by VARCHAR(128) NOT NULL,
    source_citation TEXT NOT NULL,
    rules JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS analyses (
    analysis_id VARCHAR(64) PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    role VARCHAR(32) NOT NULL,
    rule_set_version_id VARCHAR(64) NOT NULL REFERENCES rule_set_versions(version_id),
    product_name_hint VARCHAR(255) NULL,
    category VARCHAR(64) NOT NULL,
    origin VARCHAR(32) NOT NULL,
    city VARCHAR(128) NULL,
    state VARCHAR(128) NULL,
    lat DOUBLE PRECISION NULL,
    lng DOUBLE PRECISION NULL,
    product_context JSONB NOT NULL,
    overall_status VARCHAR(32) NOT NULL CHECK (overall_status IN ('PASS', 'FAIL', 'UNVERIFIED')),
    summary JSONB NOT NULL,
    images JSONB NOT NULL,
    extracted_fields JSONB NOT NULL,
    rule_results JSONB NOT NULL,
    qr_cross_verification JSONB NOT NULL,
    ml_telemetry JSONB NULL,
    audit_trail JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_analyses_status_city ON analyses (overall_status, city);
CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses (created_at DESC);

CREATE TABLE IF NOT EXISTS consumer_complaints (
    complaint_id VARCHAR(64) PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    product_name VARCHAR(255) NOT NULL,
    brand_or_seller VARCHAR(255) NOT NULL,
    category VARCHAR(64) NOT NULL,
    issue_type VARCHAR(64) NOT NULL,
    description TEXT NOT NULL,
    printed_mrp NUMERIC(10, 2) NULL,
    charged_price NUMERIC(10, 2) NULL,
    overcharge_amount NUMERIC(10, 2) NULL,
    reporter_name VARCHAR(128) NOT NULL,
    reporter_contact VARCHAR(128) NULL,
    location JSONB NOT NULL,
    city VARCHAR(128) NOT NULL,
    state VARCHAR(128) NOT NULL,
    evidence_object_key VARCHAR(512) NULL,
    linked_analysis_id VARCHAR(64) NULL,
    severity VARCHAR(32) NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
    status VARCHAR(32) NOT NULL CHECK (status IN ('submitted', 'under_review', 'escalated', 'resolved', 'dismissed')),
    assigned_officer VARCHAR(255) NULL,
    resolution_note TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_complaints_status_city ON consumer_complaints (status, city);
CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON consumer_complaints (created_at DESC);

CREATE TABLE IF NOT EXISTS smart_notifications (
    notification_id VARCHAR(64) PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    type VARCHAR(64) NOT NULL,
    severity VARCHAR(32) NOT NULL CHECK (severity IN ('critical', 'warning', 'info')),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    city VARCHAR(128) NULL,
    state VARCHAR(128) NULL,
    target_tab VARCHAR(32) NOT NULL,
    target_id VARCHAR(64) NULL,
    read BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_notifications_read_created ON smart_notifications (read, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_events (
    event_id VARCHAR(64) PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actor VARCHAR(128) NOT NULL,
    role VARCHAR(32) NOT NULL,
    action VARCHAR(128) NOT NULL,
    target VARCHAR(128) NOT NULL,
    outcome VARCHAR(32) NOT NULL,
    details TEXT NOT NULL
);
