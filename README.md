# StudentPulse AI 🎓
Name - Dhruv Rastogi
> **Evidence-Based Career Competency & Skill Intelligence for College Students**

StudentPulse AI helps college students understand their academic coursework, technical skills, project contributions, interview readiness, and career goals in one unified, credible platform.

It answers the three vital questions every college student faces:
1. **What am I aiming for?** — Clarifies career role requirements, target proficiency benchmarks, and competency weights.
2. **What evidence do I have for the skills that role needs?** — Audits concrete coursework, exams, projects with personal contributions, certifications, and mock interview practice.
3. **What should I work on next, and why?** — Produces an actionable, grounded plan linking each recommendation directly to specific evidence gaps or unmeasured skills.

---

## Google Stitch Design Direction

StudentPulse AI is crafted using the **Google Stitch design system**:
- **Calm, institutional university feel:** Clean lines, generous white space, restrained university palette (deep navy/slate `#0F172A`, calming teal `#0D9488`, and warm amber `#D97706`).
- **Authentic and grounded:** Completely free of decorative AI neon gradients, floating chat bubbles, or hype copy. It looks and behaves like an authentic academic advising tool.
- **Accessible & Transparent:** Keyboard-accessible focus states, high contrast ratios, screen-reader table summaries for all visual charts, and open formula audits.

---

## Core Pillars & Mathematical Principles

### 1. Missing Data Honesty (Zero Mastery Is Not Zero Evidence)
Traditional algorithms penalize unmeasured skills as `0%`, severely distorting student standing. StudentPulse AI strictly distinguishes:
- **Skill Proficiency (0–100%)**: Computed *only* across competencies with verified evidence.
- **Evidence Coverage (0–100%)**: The percentage of required role competencies with at least one verified evidence item.

Unmeasured skills are excluded from the readiness average and explicitly reported under **Unmeasured Competencies** with recommendations to collect baseline evidence.

### 2. Configurable Evidence Calibration Weights
Evidence sources carry calibrated weights reflecting academic and industry rigor:
- **Assessments (Exams, Lab Practicals, Quizzes):** `35%`
- **Projects (Verified Personal Contributions):** `30%`
- **Technical & Behavioral Interviews:** `20%`
- **Certifications & Extracurriculars:** `15%`

### 3. Recency Decay Multipliers
Older evidence is smoothly discounted to encourage ongoing retention:
- $\le 90$ days: `1.00x`
- $91 - 180$ days: `0.90x`
- $181 - 365$ days: `0.80x`
- $> 365$ days: `0.70x` (floor)

### 4. Grounded Action Recommendations
- **When evidence is weak or absent:** Recommends completing an initial quiz or lab to establish baseline data — *never asserts deficiency without evidence*.
- **When verified evidence shows a gap:** Recommends targeted study, citing the specific assessment score and target benchmark.
- **When evidence is sparse (1 source):** Recommends an interview practice drill to validate competency.

---

## System Architecture

```
studentpulseAII/
├── backend/
│   ├── app/
│   │   ├── analytics/               # Core Python analytical engines
│   │   │   ├── normalizer.py        # Normalizes raw scores, letter grades, GPAs to 0-100
│   │   │   ├── evidence_scorer.py   # Source weights, recency decay, missing data checks
│   │   │   ├── readiness_scorer.py  # Role readiness average & evidence coverage
│   │   │   ├── recommender.py       # Grounded recommendation engine
│   │   │   └── service.py           # DB analytics coordinator
│   │   ├── ai/                      # AI provider & deterministic fallback
│   │   │   ├── base.py              # Abstract interfaces & Pydantic output schemas
│   │   │   ├── fallback.py          # Grounded STAR-rubric engine (no API key needed!)
│   │   │   └── service.py           # Sanitization & provider orchestrator
│   │   ├── api/                     # Validated FastAPI REST endpoints
│   │   │   ├── dashboard.py         # Dashboard metrics & formula audit
│   │   │   ├── students.py          # Profile management
│   │   │   ├── roles.py             # Career roles & competency requirements
│   │   │   ├── assessments.py       # Assessment CRUD & evidence linkage
│   │   │   ├── skills.py            # Skill catalog & manual evidence logging
│   │   │   ├── projects.py          # Project logging with personal contributions
│   │   │   ├── interviews.py        # Interactive interview drills & rubric evaluations
│   │   │   ├── actions.py           # Dynamic grounded recommendations & status toggles
│   │   │   └── demo.py              # Instant demo reset endpoint
│   │   ├── models.py                # SQLAlchemy ORM models (SQLite)
│   │   ├── schemas.py               # Pydantic v2 validated schemas
│   │   ├── seed_data.py             # Synthetic student journey (Maya Lin)
│   │   └── main.py                  # FastAPI app & static frontend mount
│   ├── tests/                       # Complete pytest suite (19 passing unit tests)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/              # Google Stitch UI components
│   │   │   ├── Navbar.tsx           # University header, demo badge & reset trigger
│   │   │   ├── ScoreBadge.tsx       # Distinct evidence status badges
│   │   │   ├── EvidenceBar.tsx      # Accessible progress & target marker bars
│   │   │   ├── TrendChart.tsx       # SVG line chart with accessible screen-reader table
│   │   │   ├── CalculationExplainerModal.tsx # Transparent formula audit drawer
│   │   │   └── EmptyState.tsx       # Action-oriented empty states
│   │   ├── pages/                   # Main student experience views
│   │   │   ├── DashboardPage.tsx    # Live KPIs, coverage, unmeasured banner, actions
│   │   │   ├── ProfilePage.tsx      # Student details & editable role requirements
│   │   │   ├── AssessmentsPage.tsx  # Normalized scoring & skill mapping
│   │   │   ├── SkillsPage.tsx       # Evidence breakdown drawer & manual logging
│   │   │   ├── ProjectsPage.tsx     # Practical projects with personal contributions
│   │   │   ├── InterviewPracticePage.tsx # Interactive Q&A with structured STAR rubrics
│   │   │   └── ActionPlanPage.tsx   # Grounded action plan & gap re-analysis
│   │   ├── services/api.ts          # Typed API client
│   │   └── types/index.ts           # Shared TypeScript interfaces
│   ├── dist/                        # Production optimized build
│   └── package.json
├── .env.example                     # Environment template
├── start.sh                         # 1-click startup script
└── README.md
```

---

## Quickstart & Local Setup

### Prerequisites
- Python 3.10+
- Node.js 18+ and pnpm (or npm)

### Option 1: 1-Click Unified Runner (Recommended)
The fastest way to run both backend and production frontend:
```bash
./start.sh
```
Open **[http://localhost:8000](http://localhost:8000)** in your browser.
API Swagger Documentation is available at **[http://localhost:8000/docs](http://localhost:8000/docs)**.

### Option 2: Running Development Servers Separately

**1. Backend (FastAPI):**
```bash
cd backend
python3 -m pip install -r requirements.txt
python3 -m uvicorn app.main:app --reload --port 8000
```

**2. Frontend (Vite Dev Server with Hot Reload):**
```bash
cd frontend
pnpm install
pnpm run dev
```
Open **[http://localhost:5173](http://localhost:5173)**. Requests to `/api` automatically proxy to the FastAPI backend.

---

## Synthetic Demo Data Journey

The application comes pre-seeded with a realistic university student persona:
- **Student:** Maya Lin (3rd-year CS & Data Systems undergraduate at Pacific Crest University, Class of 2027).
- **Target Role:** Software Engineer (Backend & Distributed Systems).
- **Coursework Evidence:**
  - CS301 Advanced Data Structures Exam: `94%`
  - CS340 Database Systems SQL Lab: `86%`
  - CS420 Distributed Systems Quiz: `74%`
  - CS315 Software Testing Practicum: `88%`
- **Projects:**
  - *Campus Pulse Booking Platform:* FastAPI + SQLite (Personal Contribution: 18 REST endpoints & concurrency test suite).
  - *Distributed KV Cache:* Go + gRPC (Personal Contribution: LRU cache eviction & benchmark profiling).
- **Interview Drill:** STAR-evaluated response on Hash Map vs Balanced BST range scans (`88%`).
- **Unmeasured Competency Demonstration:**
  - **Cloud Infrastructure & Containerization:** Has `0` evidence records.
  - The dashboard prominently displays **1 Unmeasured Competency (85.7% Coverage)** and warns: *"Skills with no data are never assumed to be zero."*

To reset demo data at any time, click **"Reset Demo Data"** in the top navigation bar or send `POST /api/demo/reset`.

---

## Running Verification Checks

### Backend Unit Tests
Execute the comprehensive test suite covering score normalization, evidence weighting, recency decay, unmeasured skill exclusion, and recommendation prioritization:
```bash
export PYTHONPATH="backend:$PYTHONPATH"
python3 -m pytest backend/tests -v
```
*(All 19 tests pass cleanly.)*

### Frontend Typecheck & Build
```bash
cd frontend
pnpm run build
```
*(Zero TypeScript or bundling errors.)*

---

## Privacy, Safety, and Reliability

- **Synthetic Data Only:** The demo operates purely on synthetic student records and does not collect or log personal data.
- **Untrusted Input Sanitization:** All student-entered inputs are truncated and sanitized to prevent prompt injections.
- **Zero API Key Dependency:** The core demo operates 100% offline using the built-in deterministic rubric provider. If a `GEMINI_API_KEY` is provided, StudentPulse calls it securely from the backend and reverts to fallback gracefully on failure.
- **Academic Disclaimer:**
  > *"Estimated based on available student evidence. Not a hiring prediction or employment outcome guarantee."*

---

## Known Limitations & Production Enhancements
1. **Multi-tenancy & Authentication:** The MVP uses a default active student session (`student-demo-1`) for clean zero-setup evaluation. Production deployment would integrate OAuth2/SAML with university single sign-on (SSO).
2. **LMS Integration:** In production, assessment results could be imported via Canvas, Blackboard, or GitHub Classroom LTI integrations.
3. **Audio Speech-to-Text:** Mock interviews currently evaluate typed responses; future revisions could add live browser audio recording and transcription.

---

**StudentPulse AI** — *Empowering students through transparent, evidence-grounded career readiness.*
