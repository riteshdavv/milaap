<div align="center">

# MILAAP

### Interactive 3D Wedding Seating Optimization & Crisis Re-Planning

[![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F-111111?style=for-the-badge&logo=threedotjs&logoColor=white)](https://docs.pmnd.rs/react-three-fiber)
[![OR-Tools](https://img.shields.io/badge/Google_OR--Tools-CP--SAT-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://developers.google.com/optimization)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![AWS Step Functions](https://img.shields.io/badge/AWS-Step_Functions-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white)](https://aws.amazon.com/step-functions/)

<br/>

**MILAAP** turns high-stakes event seating into a live, spatial, constraint-driven workflow. Set inside the **Royal Winter Pavilion**, it pairs a custom **Three.js / React Three Fiber** 3D ballroom with a **Google OR-Tools CP-SAT** solver and a natural-language constraint assistant.

[Capabilities](#key-capabilities) · [Cast](#the-briefing-cast) · [Architecture](#architecture) · [Quick Start](#getting-started-locally) · [Structure](#repository-structure)

</div>

---

<div align="center">

| 400 Guests | 50 Tables | Exact CP-SAT | Step-Free Routing |
| :---: | :---: | :---: | :---: |
| Full winter wedding scenario with social & physical rules | 4 thermal/proximity zones with instanced 3D rendering | Hard constraints + minimal-churn live re-optimization | Live `WheelchairRoutePath` corridor verification |

</div>

---

## Why MILAAP?

Seating 400 guests across 50 tables is a coupled **spatial** and **combinatorial** problem—not a spreadsheet problem. When late RSVPs, family conflicts, heating-zone needs, or wheelchair access requirements arrive minutes before doors open, MILAAP computes a mathematically valid plan while minimizing disruption to already-seated guests.

> [!IMPORTANT]
> Every solved plan is independently verified by [`validation.py`](services/solver/validation.py), and conflicting rules surface structured infeasibility diagnostics via [`diagnostics.py`](services/solver/diagnostics.py) rather than silent failures.

---

## The Briefing Cast

MILAAP opens inside the 3D pavilion with a guided scenario briefing from the event's key stakeholders:

<table>
  <tr>
    <td align="center" width="33%">
      <img src="apps/web/public/assets/characters/ananya/happy.png" width="120" alt="Ananya" /><br/>
      <strong>Ananya</strong><br/>
      <sub>Lead Event Organizer</sub><br/><br/>
      <sub>Drives crisis re-planning, late RSVPs, and minimal-churn optimization.</sub>
    </td>
    <td align="center" width="33%">
      <img src="apps/web/public/assets/characters/kabir/neutral.png" width="120" alt="Kabir" /><br/>
      <strong>Kabir</strong><br/>
      <sub>Venue Coordinator</sub><br/><br/>
      <sub>Owns table zones, patio heating, capacity limits, and step-free corridors.</sub>
    </td>
    <td align="center" width="33%">
      <img src="apps/web/public/assets/characters/meera/neutral.png" width="120" alt="Meera" /><br/>
      <strong>Meera</strong><br/>
      <sub>Family Representative</sub><br/><br/>
      <sub>Advocates for family cohesion, VIP placements, and rivalry separation.</sub>
    </td>
  </tr>
</table>

---

## Key Capabilities

### 1. Interactive 3D Ballroom & Accessibility Verification
- **50-Table Instanced Venue:** Custom Blender-authored assets (`.glb`) rendered with smooth camera presets, zone overlays (`heated_centre`, `warm_inner`, `near_window`, `near_entrance`), and click-to-inspect tables.
- **Wheelchair Route Visualizer:** [`WheelchairRoutePath.tsx`](apps/web/src/components/venue/WheelchairRoutePath.tsx) and [`accessRoute.ts`](apps/web/src/lib/accessRoute.ts) compute and render step-free paths through ballroom corridors to accessible tables.

### 2. Exact Constraint Solver (`services/solver`)
Powered by **Google OR-Tools CP-SAT**, balancing strict feasibility with minimal-churn stability:

| Hard Constraints (Non-Negotiable) | Soft Objectives (Optimized) |
| :--- | :--- |
| Every active guest seated at exactly one eligible table | Family & group cohesion bonuses |
| Strict table capacity limits | Preferred thermal / proximity zone rewards |
| Conflict-pair separation & must-sit-together groups | **Churn penalty** to avoid reshuffling seated guests |
| Accessibility, zone eligibility & locked placements | — |

### 3. Natural-Language Constraint Assistant (`/api/interpret`)
Type plain-English requests (e.g., *"Keep Meera's family near the heated centre and separate guest A from guest B"*). The API translates requests into typed `ConstraintRule` proposals and validates every guest ID, table ID, and zone against the live dataset:

`cannot_share_table` · `must_share_table` · `prefer_zone` · `avoid_zone` · `prefer_near` · `assign_table` · `avoid_table`

### 4. Live Operations Tooling
- **Late RSVP & Re-Optimization Modal:** Add, update, or remove guests and re-solve with minimal churn.
- **Guest Directory & Table Inspector:** Search guests, inspect table capacity/rules, and lock specific seats.
- **CSV Import / Export & Floor Plan Export:** Load custom guest lists and export final seating charts and floor plans.

---

## Architecture

MILAAP separates the interactive 3D client from the stateless constraint solver and models production orchestration with **AWS Step Functions**.

```mermaid
flowchart LR
    U(["Organizer (Browser)"]) --> WEB["Next.js 14 + React Three Fiber"]
    WEB -->|"/api/interpret"| LLM["LLM Provider (Groq / OpenRouter)"]
    WEB -->|"/api/solve"| SOLVER["Python OR-Tools CP-SAT Solver"]

    subgraph AWS["AWS Production Workflow (infrastructure/seating_workflow.asl.json)"]
        direction LR
        SFN["Step Functions"] --> VAL["ValidateProblem\nLambda + DynamoDB"]
        VAL --> LAM["Solver Container Lambda\nPython 3.11 + OR-Tools"]
        LAM --> CHK{"OPTIMAL / FEASIBLE\n& Valid?"}
        CHK -->|"Yes"| PER["PersistPlanVersion\nDynamoDB + CloudWatch"]
        CHK -->|"No"| DIAG["RecordInfeasible\nDiagnostics"]
    end
```

- **Containerized Solver ([`Dockerfile`](services/solver/Dockerfile)):** Built on `public.ecr.aws/lambda/python:3.11`, packaging OR-Tools CP-SAT, validation, and diagnostics behind `handler.lambda_handler`.
- **Stateful Orchestration ([`seating_workflow.asl.json`](infrastructure/seating_workflow.asl.json)):** Coordinates problem loading, optimistic concurrency checks in DynamoDB, retry-safe Lambda execution, independent plan validation, and immutable plan version persistence.

---

## Getting Started Locally

### Prerequisites
- **Node.js** `18+` and **npm**
- **Python** `3.11+`

### 1. Python Solver Environment
From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r services/solver/requirements.txt
pytest -q
```

### 2. Web App & AI Assistant
Install dependencies in `apps/web`:

```bash
cd apps/web
npm install
```

*(Optional)* Create `apps/web/.env.local` to enable natural-language constraint parsing via `/api/interpret`:

```env
GROQ_API_KEY=your_groq_api_key
# Or use OpenRouter:
# OPENROUTER_API_KEY=your_openrouter_api_key
```

Start the development server and open [http://localhost:3000](http://localhost:3000):

```bash
npm run dev
```

> [!NOTE]
> `/api/solve` invokes the Python solver directly using the repository's `.venv` (or system Python with `ortools` installed).

### 3. Type-Check & Production Build

```bash
cd apps/web
npx tsc --noEmit
npm run build
```

<details>
<summary><strong>Optional: Build the AWS Lambda Solver Container</strong></summary>

```bash
cd services/solver
docker build -t milaap-solver .
```

</details>

---

## Repository Structure

<details>
<summary><strong>Click to expand directory tree</strong></summary>

```text
milaap/
├── apps/web/                     # Next.js 14 + React Three Fiber frontend & API routes
│   ├── src/app/api/              # /api/dataset, /api/solve, /api/interpret
│   ├── src/components/venue/     # 3D ballroom, camera controls, instanced tables, wheelchair route
│   ├── src/components/planning/  # Table inspector, guest directory, assistant, late RSVP & architecture modals
│   ├── src/components/ui/        # HUD and camera preset controls
│   ├── src/stores/               # Zustand stores (experience, dialogue, planning)
│   └── public/assets/            # 3D models (.glb), textures, and character portraits
├── services/solver/              # Python OR-Tools CP-SAT solver, validator, diagnostics, Lambda handler
├── infrastructure/               # AWS Step Functions definition (seating_workflow.asl.json)
├── datasets/                     # Sample venue/guests and 400-guest winter wedding scenario generator
├── blender/                      # Blender source scene (milaap_ballroom.blend) and asset build script
└── tests/                        # Unit tests (solver rules) and 400-guest re-optimization scenario tests
```

</details>
