<div align="center">

# 🏷️ LabelSure

### AI-Assisted Legal Metrology (Packaged Commodities) Rules, 2011 Compliance Screening & Enforcement Platform

[![SIH Problem Statement](https://img.shields.io/badge/SIH-Problem%20Statement%20PS34%20%2F%20SIH26034-blue.svg)](#smart-india-hackathon)
[![Team Code Cartel](https://img.shields.io/badge/Team-Code%20Cartel-emerald.svg)](#team-code-cartel)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Tests Passing](https://img.shields.io/badge/Tests-40%2F40%20Passing-brightgreen.svg)](#running-tests)
[![Node](https://img.shields.io/badge/Node-v22%2B-green.svg)](#quick-start)
[![React](https://img.shields.io/badge/React-v19-61dafb.svg)](#tech-stack)
[![FastAPI](https://img.shields.io/badge/FastAPI-v0.115%2B-009688.svg)](#tech-stack)

*From package label to proof — deterministic, confidence-aware, explainable packaging compliance verification.*

</div>

---

## 📌 Table of Contents

- [Overview](#-overview)
- [Smart India Hackathon Problem Statement](#-smart-india-hackathon-problem-statement)
- [Key Features](#-key-features)
- [Regulatory Scope (LMPC & FSSAI)](#-regulatory-scope)
- [System Architecture](#-system-architecture)
- [Quick Start](#-quick-start)
  - [Prerequisites](#prerequisites)
  - [Standalone Full-Stack Run](#option-1-standalone-full-stack-run-recommended-for-evaluation)
  - [Docker Microservices Run](#option-2-docker-compose-microservices)
- [Running Tests](#-running-tests)
- [Interactive Demo Scenarios](#-interactive-demo-scenarios)
- [REST API Reference](#-rest-api-reference)
- [Project Structure](#-project-structure)
- [Team Code Cartel](#-team-code-cartel)

---

## 🌟 Overview

**LabelSure** is an end-to-end packaging compliance intelligence platform designed to empower Legal Metrology enforcement officers, consumer protection authorities, and manufacturers (including MSMEs). 

Millions of pre-packaged commodities enter the Indian market daily across food, beverages, cosmetics, and imported goods. Manual enforcement checking is labor-intensive, error-prone, and inconsistent. Simple single-OCR systems fail when faced with multi-sided curved packages, bilingual text, camera glare, or subtle legal requirements (such as the mandatory `"Inclusive of all taxes"` phrase or correct SI metric units).

LabelSure solves this by combining:
1. **Multimodal Multilingual Perception Layer**: Ingests multiple package sides (Front, Back, Pricing, Batch), webcam captures, or dataset imagery, reading both English and Indic scripts (Hindi, Marathi, etc.) with bounding box coordinates.
2. **Deterministic Regulatory Engine**: Evaluates extracted declarations against the **Legal Metrology (Packaged Commodities) Rules, 2011** and **FSSAI Display Regulations** using formal rules, never black-box hallucinations.
3. **Digital QR Cross-Verification**: Cross-checks printed label declarations against digital QR payloads per the LMPC 2024 Digital Label Amendment, immediately surfacing MRP tampering and counterfeits.
4. **Geo-Tagged Heatmaps & Consumer Grievance Triage**: Clusters non-compliance incidents and citizen complaints across Indian cities to direct inspector field raids efficiently.
5. **Auditable Evidence & Reports**: Generates formal, tamper-evident PDF inspection certificates with visual bounding boxes and exact statutory clause citations.

---

## 🎯 Smart India Hackathon Problem Statement

- **Problem Statement ID**: PS34 / SIH26034
- **Title**: Automated Verification and Compliance Monitoring of Statutory Declarations on Pre-Packaged Commodities under Legal Metrology Rules, 2011.
- **Organization**: Department of Consumer Affairs / Legal Metrology Division.
- **Team**: **Code Cartel**

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 📸 **Multi-Side Package Ingestion** | Upload up to 6 panels (Front, Back Declarations, Side Pricing, Bottom Batch) or capture live via camera with built-in client-side compression. |
| 🔍 **Multilingual OCR & Vision** | AI perception engine with bounding box localization, confidence scoring, and support for Hindi/English declarations. |
| ⚖️ **Deterministic Rule Engine** | 11+ automated statutory checks mapped directly to Legal Metrology Rules, 2011 and FSSAI Display Regulations. |
| 📲 **QR Code Cross-Verification** | Client-side and server-side QR decoding with attribute-by-attribute comparison against printed declarations. |
| 🗺️ **Geo-Tagged Violation Heatmap** | Interactive map view clustering non-compliant packaging across Indian metropolitan hubs and districts. |
| 🛡️ **Consumer Complaint Redressal** | Public grievance portal for reporting MRP overcharging, missing declarations, or expired stock with automatic priority escalation. |
| 📜 **Versioned Rule Repository** | Centralized regulatory rule catalog with version control, activation workflows, and immutable audit logs. |
| 📄 **Tamper-Evident PDF Reports** | 1-click export of court-ready compliance certificates detailing detected values, expected values, legal clauses, and image evidence. |
| 📦 **Open Food Facts Indian FMCG Catalog** | Built-in curated dataset of popular Indian FMCG products (Maggi, Parle-G, Amul, Tata Salt, Dabur) for instant testing. |

---

## 📜 Regulatory Scope

LabelSure evaluates compliance against the following statutory mandates:

- **Rule 6(1)(a)**: Common or Generic Name of the Commodity.
- **Rule 6(1)(b)**: Net Quantity in standard SI Metric units (`g`, `kg`, `ml`, `l`, `N`, `U`) with Hindi script support (`ग्राम`, `मिली`). Rejects non-metric units (`lbs`, `oz`).
- **Rule 6(1)(c)**: Complete Name and Address of the Manufacturer, Packer, or Importer.
- **Rule 6(1)(d)**: Month and Year of Manufacture or Pre-packing (`MM/YYYY` or `MMM YYYY`). Flags ambiguous numeric formats.
- **Rule 6(1)(da)**: Mandatory Consumer Care Details (Telephone Helpline, Email Address, and Postal Address).
- **Rule 6(1)(e)**: Maximum Retail Price (MRP) formatted explicitly as `MRP ₹XX.XX (Inclusive of all taxes)`. Flags omitted tax statements.
- **Rule 6(1)(f)**: Unit Sale Price (USP) per unit measure for packages exceeding statutory thresholds.
- **Rule 6(1)(h)**: Mandatory Declaration of **Country of Origin** for all imported commodities.
- **FSSAI Display Regulations**: 14-digit FSSAI License Number placement (flags license numbers buried inside the Ingredients block).
- **LMPC 2024 Digital Amendment**: QR code digital ground-truth verification against physical print.

---

## 🏗️ System Architecture

LabelSure provides a **dual-architecture implementation** to support both rapid browser-based inspection and enterprise cloud deployment:

```mermaid
flowchart TD
    subgraph Client ["Frontend (React 19 + Tailwind CSS + Vite)"]
        UI["Inspector & MSME Web Portal"]
        Cam["Webcam & QR Scanner"]
        Map["Geo Heatmap (Google Maps)"]
        PDF["PDF Report Generator"]
    end

    subgraph BackendOption1 ["Node.js Full-Stack Engine (server.ts)"]
        Express["Express API Server"]
        GeminiPerception["Gemini Multimodal OCR Perception"]
        TSComplianceEngine["Deterministic Rule Engine (TypeScript)"]
        JSONStore["Local JSON Store (.data/labelsure.json)"]
    end

    subgraph BackendOption2 ["Python Microservice Engine (FastAPI)"]
        FastAPI["FastAPI REST Server"]
        PaddleOCR["PaddleOCR Multilingual Model"]
        TFDetector["TensorFlow Quality Model"]
        PyComplianceEngine["Deterministic Rule Engine (Python)"]
        Postgres[(PostgreSQL Database)]
        MinIO[(MinIO / S3 Storage)]
    end

    Client -->|HTTP / REST| BackendOption1
    Client -->|HTTP / REST| BackendOption2
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js**: `v20.0.0` or higher (`v22+` / `v24+` recommended)
- **npm**: `v10+` or `v11+`
- **Python**: `3.11+` (optional, for FastAPI backend)
- **Docker & Docker Compose**: (optional, for containerized run)

### Option 1: Standalone Full-Stack Run (Recommended for Evaluation)

1. **Clone the repository and enter directory**:
   ```bash
   cd "Label-Sure-Project-"
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment** (Optional):
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   > **Note**: Even without a `GEMINI_API_KEY`, LabelSure includes high-fidelity simulated perception for built-in sample fixtures and curated FMCG catalog products, allowing full end-to-end evaluation offline! To screen your own custom package images with AI Vision, supply your `GEMINI_API_KEY` in `.env`.

4. **Start the development server**:
   ```bash
   npm run dev
   ```

5. **Open in browser**:
   Navigate to [http://localhost:3000](http://localhost:3000).

---

### Option 2: Docker Compose Microservices

To run the complete distributed stack with PostgreSQL, MinIO Object Storage, FastAPI, and Nginx:

```bash
docker compose up --build
```

- **Frontend**: [http://localhost:3000](http://localhost:3000)
- **FastAPI Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **MinIO Console**: [http://localhost:9001](http://localhost:9001) (`minioadmin` / `minioadmin123`)

---

## 🧪 Running Tests

The test suite validates compliance rules, mathematical SI parsers, QR verification, input guards, and error handlers:

### TypeScript / Node Unit Tests (40 Tests)
```bash
npm test
```

### Type Checking & Build
```bash
npm run lint    # Runs tsc --noEmit
npm run build   # Production Vite bundle
```

### Python Compliance Engine Tests
```bash
PYTHONPATH=. python3 -m unittest backend/tests/test_compliance.py
```

---

## 🎮 Interactive Demo Scenarios

Within the **New Inspection** tab, you can test three realistic verification scenarios with a single click:

1. **Classic Salted Potato Chips (`chips-fail`)**:
   - **Scenario**: 2 sides (Front + Back) with deliberate non-compliance.
   - **Observed Violations**:
     - ❌ **MRP Discrepancy**: Physical packaging declares `₹40.00`, but scanned QR digital payload claims `₹45.00` (overcharging detection).
     - ❌ **Misplaced FSSAI License**: License `1001402202711` is buried inside the `INGREDIENTS` section.
     - ⚠️ **Incomplete Consumer Care**: Omits telephone helpline and email address.
   - **Outcome**: `FAIL + QR Discrepancy`.

2. **Spiced Masala Chai Premix (`chai-pass`)**:
   - **Scenario**: 2 sides with bilingual English and Hindi declarations.
   - **Observed**:
     - ✅ Net Quantity `250 g (शुद्ध भार: 250 ग्राम)` in SI metric units.
     - ✅ Full statutory `MRP ₹180.00 (Inclusive of all taxes)`.
     - ✅ 14-digit FSSAI License properly placed under logo.
     - ✅ QR verification perfectly matches physical print.
   - **Outcome**: `PASS`.

3. **Wild Forest Honey (`honey-unverified`)**:
   - **Scenario**: 1 side with camera glare and blurred pricing text.
   - **Observed**:
     - ❓ Ambiguous date declaration and low-contrast pricing.
   - **Outcome**: `UNVERIFIED` — safely flagged for manual human officer review rather than false clearance.

4. **Open Food Facts Indian FMCG Catalog**:
   - Live browser for inspecting real Indian FMCG packaging: Maggi Noodles, Parle-G, Amul Butter, Tata Salt, Real Mango Juice, and imported Ferrero Rocher.

---

## 📡 REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health status and active perception engines |
| `GET` | `/api/config` | Frontend runtime configuration (Maps API keys) |
| `GET` | `/api/analyses` | List recent compliance inspection records |
| `GET` | `/api/analyses/:id` | Fetch detailed report for a specific inspection |
| `POST` | `/api/analyses` | Upload package images (up to 6) and trigger screening pipeline |
| `POST` | `/api/analyses/:id/review` | Officer human review decision (`verified_pass`, `verified_fail`) |
| `DELETE` | `/api/analyses/:id` | Delete inspection record (data retention control) |
| `GET` | `/api/rules` | Fetch active regulatory rule set versions and audit logs |
| `POST` | `/api/rules/versions` | Create or update regulatory rule definitions |
| `GET` | `/api/complaints` | Retrieve consumer complaints feed |
| `POST` | `/api/complaints` | Submit consumer complaint with photo evidence |
| `PATCH` | `/api/complaints/:id/status` | Triage complaint (`under_review`, `escalated`, `resolved`) |
| `GET` | `/api/notifications` | Fetch real-time officer smart notifications |
| `GET` | `/api/dataset/summary` | Open Food Facts India catalog metadata summary |
| `GET` | `/api/dataset/products` | Search catalog by category, origin, and keyword |
| `GET` | `/api/dataset/products/:code` | Retrieve single product details by barcode |
| `GET` | `/api/dataset/image-proxy` | Secure image proxy with domain allowlisting |

---

## 📁 Project Structure

```
Label-Sure-Project-/
├── index.html                    # Application HTML shell
├── server.ts                     # Full-stack Node.js Express & Vite development server
├── package.json                  # Node dependencies and scripts
├── tsconfig.json                 # TypeScript compiler configuration
├── vite.config.ts                # Vite build and asset packaging configuration
├── docker-compose.yml            # Multi-container orchestration (FastAPI, Postgres, MinIO, Nginx)
├── Dockerfile.frontend           # Multi-stage production container for React UI
├── .env.example                  # Environment configuration template
│
├── .data/                        # Persistent store directory
│   ├── labelsure.json            # Inspections, complaints, and rules JSON store
│   └── openfoodfacts-india.json  # Curated Indian FMCG dataset catalog
│
├── backend/                      # Python FastAPI microservice
│   ├── Dockerfile                # Production FastAPI container
│   ├── requirements.txt          # Python dependencies
│   ├── app/
│   │   ├── main.py               # FastAPI application and routing
│   │   ├── compliance_engine.py  # Python deterministic LMPC rule evaluation
│   │   ├── config.py             # App settings and environment variables
│   │   ├── db.py                 # SQLAlchemy session and connection pooling
│   │   ├── models.py             # PostgreSQL database schemas
│   │   ├── storage.py            # MinIO / AWS S3 client
│   │   └── ml/                   # ML models (PaddleOCR, TensorFlow)
│   ├── sql/schema.sql            # Initial PostgreSQL schema
│   └── tests/test_compliance.py  # Python unit tests
│
├── infra/aws/terraform/          # AWS Cloud deployment infrastructure (ECS, RDS, S3)
│
├── public/                       # Static public assets
│   └── assets/aistudio/          # Official PRD, SRS, and presentation slide decks
│
└── src/                          # Frontend source code
    ├── main.tsx                  # React DOM bootstrap
    ├── App.tsx                   # Main application layout and role-based navigation
    ├── components/
    │   ├── NewInspectionView.tsx       # Package upload, webcam, and pipeline trigger
    │   ├── InspectionReportView.tsx    # Detailed report with evidence cards & PDF export
    │   ├── EvidenceImageViewer.tsx     # Bounding box visual inspection overlay
    │   ├── GeoViolationHeatmap.tsx     # Regional violation clustering map
    │   ├── ComplaintsView.tsx          # Consumer complaint redressal portal
    │   ├── RuleRepositoryView.tsx      # Regulatory rule management & audit log
    │   ├── MonitoringDashboardView.tsx # Executive metrics and alert center
    │   ├── DatasetCatalogSection.tsx   # Open Food Facts Indian catalog browser
    │   └── WebcamCapturePanel.tsx      # In-browser live camera capture
    ├── server/
    │   ├── geminiExtractor.ts    # Multilingual OCR extraction & offline fallback
    │   ├── datasetCatalog.ts     # Open Food Facts data loader & search
    │   └── store.ts              # Data persistence manager
    ├── shared/
    │   ├── complianceEngine.ts   # Core TypeScript deterministic LMPC rule engine
    │   ├── rules.ts              # Canonical LMPC & FSSAI rule definitions
    │   ├── types.ts              # Shared domain TypeScript types
    │   └── validation.ts         # Input guards & image magic-byte verification
    └── utils/
        ├── api.ts                # Resilient API fetcher with retries & warmup handling
        ├── imageOptimizer.ts     # Client-side image resizing and optimization
        ├── pdfReport.ts          # jsPDF inspection certificate generator
        ├── qrDecoder.ts          # Pure-JS QR code decoder
        └── sampleFixtures.ts     # Programmatic demo package canvas generators
```

---

## 👥 Team Code Cartel

Built for the **Smart India Hackathon (SIH)** — Problem Statement **PS34 / SIH26034**.

- **Team Name**: Code Cartel
- **Lead Developer & Contact**: Niharika Porwal ([niharikaporwal59@gmail.com](mailto:niharikaporwal59@gmail.com))

---

<div align="center">
  <b>LabelSure</b> — <i>Upholding Fair Trade & Consumer Rights Across Indian Packaging.</i>
</div>
