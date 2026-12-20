# MILAAP

**Interactive 3D Wedding Seating Optimization and Crisis Re-Planning**

MILAAP turns high-stakes event seating into a live, spatial, constraint-driven workflow. Set inside the **Royal Winter Pavilion** (a 400-guest, 50-table ballroom), it pairs a custom **Three.js / React Three Fiber** 3D venue with a **Google OR-Tools CP-SAT** optimization engine and a natural-language constraint assistant.

When last-minute RSVPs, family conflicts, heating-zone needs, or wheelchair accessibility requirements arrive minutes before doors open, MILAAP solves for a mathematically valid seating plan while minimizing disruption to guests who are already seated.

---

## Why MILAAP?

Seating 400 guests across 50 tables is not a spreadsheet problem. It is a coupled spatial and combinatorial problem:

- **Hard social rules:** Family politics, rival branches, and must-sit-together groups cannot be violated.
- **Physical venue constraints:** Guests who need heated center tables, quiet areas away from drafts, or step-free wheelchair access can only be placed at eligible tables.
- **Last-minute churn:** Adding a late RSVP or moving one VIP should not reshuffle 300 other guests.
- **Spatial verification:** A seating plan only works if the route from the entrance to every accessible table is genuinely clear on the ballroom floor.

---

## Key Capabilities

### 1. Guided Scenario and Interactive 3D Ballroom
- Opens with an in-venue briefing from **Ananya** (Lead Event Organizer), **Kabir** (Venue Coordinator), and **Meera** (Family Representative).
- Renders a 50-table ballroom with instanced geometry, zone indicators (`heated_centre`, `warm_inner`, `near_window`, `near_entrance`), smooth camera presets, and click-to-inspect tables.
- Includes a live **Wheelchair Route** visualizer (`WheelchairRoutePath`) that computes and renders step-free paths across ballroom corridors.

### 2. Exact Constraint Solver (`services/solver`)
Powered by **Google OR-Tools CP-SAT**, the solver enforces non-negotiable hard constraints while optimizing soft preferences:
- **Hard constraints:** Every active guest seated at exactly one eligible table, strict table capacity limits, conflict-pair separation, must-sit-together groups, accessibility/zone eligibility, and locked guest placements.
- **Soft objectives & stability:** Rewards family/group cohesion and preferred zones, while penalizing unnecessary seat changes (churn) during live re-optimization.
- **Independent validation & diagnostics:** Every solved plan is verified by a standalone validator (`validation.py`), with structured infeasibility diagnostics (`diagnostics.py`) if constraints contradict each other.

### 3. Natural-Language Constraint Assistant (`/api/interpret`)
- Organizers can type requests in plain English (for example, *"Keep Meera's family near the heated centre and separate guest A from guest B"*).
- The API translates the request into typed `ConstraintRule` proposals (`cannot_share_table`, `must_share_table`, `prefer_zone`, `avoid_zone`, `prefer_near`, `assign_table`, `avoid_table`) and sanitizes all guest IDs, table IDs, and zones against the live dataset before applying them.

### 4. Live Operations Tooling
- **Late RSVP & Re-Optimization Modal:** Add, update, or remove guests and re-solve with minimal churn.
- **Guest Directory & Table Inspector:** Search guests, inspect table capacity/rules, and lock specific placements.
- **CSV Import / Export & Floor Plan Export:** Bring in custom guest lists and export final seating charts and floor plans.

---

## Architecture

MILAAP separates the interactive 3D client from the stateless constraint solver and models production orchestration with AWS Step Functions.

```mermaid
flowchart LR
    U["Organizer (Browser)"] --> WEB["Next.js + React Three Fiber App"]
    WEB -->|"/api/interpret"| LLM["LLM Provider (Groq / OpenRouter)"]
    WEB -->|"/api/solve"| SOLVER["Python OR-Tools CP-SAT Solver"]

    subgraph AWS["AWS Production Workflow (infrastructure/seating_workflow.asl.json)"]
        SFN["AWS Step Functions"] --> VAL["ValidateProblem Lambda + DynamoDB"]
        VAL --> LAM["Containerized Solver Lambda (Python 3.11 + OR-Tools)"]
        LAM --> CHK{"OPTIMAL / FEASIBLE & Valid?"}
        CHK -->|"Yes"| PER["PersistPlanVersion Lambda (DynamoDB + CloudWatch)"]
        CHK -->|"No"| DIAG["RecordInfeasibleDiagnostics"]
    end
```

### Where AWS Fits
- **Containerized Solver (`services/solver/Dockerfile`):** Built on `public.ecr.aws/lambda/python:3.11`, packaging OR-Tools CP-SAT, validation, and diagnostics behind `handler.lambda_handler`.
- **Stateful Orchestration (`infrastructure/seating_workflow.asl.json`):** An AWS Step Functions state machine coordinates problem loading, optimistic concurrency version checks in DynamoDB, retry-safe Lambda execution, independent plan validation, and immutable plan version persistence with CloudWatch metrics.

---

## Repository Structure

```text
milaap/
├── apps/web/                     # Next.js 14 + React Three Fiber frontend & API routes
│   ├── src/app/api/              # /api/dataset, /api/solve, /api/interpret
│   ├── src/components/venue/     # 3D ballroom, camera controls, instanced tables, wheelchair route
│   ├── src/components/planning/  # Table inspector, guest directory, assistant, late RSVP & architecture modals
│   ├── src/components/ui/        # HUD and camera preset controls
│   ├── src/stores/               # Zustand stores (experience, dialogue, planning)
│   └── public/assets/            # 3D models, textures, and character portraits
├── services/solver/              # Python OR-Tools CP-SAT solver, validator, diagnostics, Lambda handler
├── infrastructure/               # AWS Step Functions definition (seating_workflow.asl.json)
├── datasets/                     # Sample venue/guests and 400-guest winter wedding scenario generator
├── blender/                      # Blender source scene (milaap_ballroom.blend) and asset build script
└── tests/                        # Unit tests (solver rules) and 400-guest re-optimization scenario tests
```

---

## Getting Started Locally

### Prerequisites
- **Node.js** 18+ and **npm**
- **Python** 3.11+

### 1. Set Up the Python Solver Environment
From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r services/solver/requirements.txt
```

Run the solver test suite (unit rules + 400-guest re-optimization scenario) to verify everything is working:

```bash
pytest -q
```

### 2. Configure and Run the Web App
Install dependencies in `apps/web`:

```bash
cd apps/web
npm install
```

Create `apps/web/.env.local` if you want to enable the AI natural-language constraint assistant (`/api/interpret`). You can configure either Groq or OpenRouter:

```env
# Optional: enable natural-language constraint parsing
GROQ_API_KEY=your_groq_api_key
# Or use OpenRouter:
# OPENROUTER_API_KEY=your_openrouter_api_key
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The `/api/solve` route invokes the Python solver directly using the repository's `.venv` (or system Python with `ortools` installed).

### 3. Type-Check and Build

```bash
cd apps/web
npx tsc --noEmit
npm run build
```

---

## AWS Solver Container (Optional)

To build the AWS Lambda container image for the CP-SAT solver:

```bash
cd services/solver
docker build -t milaap-solver .
```

The state machine definition for Step Functions orchestration is located at `infrastructure/seating_workflow.asl.json`.
