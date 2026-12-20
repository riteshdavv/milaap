**Repository:** https://github.com/riteshdavv/milaap  
**Live App:** https://milaap.amplify.app/  
**Demo Video:** [FILL: Demo video URL]

# MILAAP — Shaadi Seating Solver

MILAAP seats 400 guests across 50 tables at a winter wedding in 10.7 s with 0 constraint violations. When a 5-guest family RSVPs late, it re-optimizes in 3.5 s while moving only 4 of 400 existing guests.

![Winter mode with table inspector]([FILL: path or URL to Winter mode + table inspector screenshot])  
![Late-RSVP re-solve result]([FILL: path or URL to Late-RSVP result screenshot])

## Problem
Wedding planners and families running large Indian winter weddings face a coupled spatial and combinatorial seating problem. Across 400 guests and 50 tables, everyone competes for heated central tables while elders must stay away from draft-prone windows and entrances. Guests using wheelchairs require accessible tables with step-free corridors, feuding relatives cannot share tables, and families expect to sit together. Spreadsheets break down minutes before doors open when a family RSVPs late: manual edits trigger cascading capacity overflows or force dozens of already-seated guests to move.

## What We Built
MILAAP pairs an interactive 3D venue with an exact constraint solver and natural-language rule parsing:

- **3D Venue & Overlays (`apps/web`):** Built with Next.js 15 and React Three Fiber, the 50-table *Royal Winter Pavilion* provides Winter thermal/draft zone overlays, Access mode with step-free wheelchair corridor routing, and click-to-inspect table panels.
- **CP-SAT Solver & Validator (`services/solver`):** Uses Google OR-Tools CP-SAT with hard constraints for table capacity, conflict separation, must-sit groups, wheelchair eligibility, locked seats, and keeping grandparents off draft-prone window and entrance tables. Soft objectives weight warmth shortfall, stage visibility, group cohesion, proximity, conflict-pair distance (>16 m), and seat-movement penalties. Every plan is verified by `services/solver/validation.py`, and contradictions surface structured explanations from `services/solver/diagnostics.py`.
- **Natural-Language Rules (`/api/interpret`):** Filters and compacts the 400-guest roster to up to 60 query-matched and accessibility-priority guests, then translates plain-English requests into structured rules via **Groq or OpenRouter** (not AWS) with a deterministic fallback and strict ID/zone validation.
- **Late RSVP Re-Solve & Exports:** Adding late guests re-optimizes while penalizing seat changes. On `datasets/winter_wedding_400.json`, the initial 400-guest solve takes 10.7 s (0 violations), and a 5-guest late RSVP re-solves in 3.5 s with 4 existing guests moved (0 violations); all 9 solver `pytest` tests pass. Planners can import CSVs and export CSV rosters, JSON snapshots, SVG floor plans, and printable plan-and-roster views.

## Where AWS Fits
```text
Next.js (Amplify Gen 3) ──▶ /api/solve ──▶ Lambda Container (OR-Tools CP-SAT)
        │                                          ▲
        └──▶ /api/interpret (Groq/OpenRouter)      │
                                            Step Functions (ASL)
                                     Validate ─▶ Solve ─▶ Persist (DynamoDB + CloudWatch)
```

- **AWS Amplify Hosting (`apps/web/amplify.jsonc`, `/api/dataset`):** Configured with `@aws-amplifygen3/adapter-nextjs` and deployed live at https://milaap.amplify.app/, with `/api/dataset` bundling `winter_wedding_400.json` for serverless execution.
- **AWS Lambda Container (`services/solver/Dockerfile`, `services/solver/handler.py`):** Built on `public.ecr.aws/lambda/python:3.11` with OR-Tools CP-SAT and deployed behind a Lambda Function URL (`SOLVER_LAMBDA_URL`). `handler.py` unwraps Function URL HTTP envelopes, and `/api/solve` invokes it with an 18–20 s time limit (falling back to local Python `.venv` when unset).
- **AWS Step Functions (`infrastructure/seating_workflow.asl.json`):** Designed state machine (`LoadAndValidateProblem` → `SolveSeatingPlan` → `CheckSolverOutcome` → `PersistPlanVersion` / `RecordInfeasibleDiagnostics`), mirrored as `workflow_trace` in `/api/solve` and the UI's AWS Proof drawer.
- **Amazon DynamoDB & CloudWatch:** Designed in `seating_workflow.asl.json` (optimistic concurrency plan snapshots) and structured JSON logging in `handler.py`; not yet provisioned via IaC in the repo.

## Run It
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r services/solver/requirements.txt && pytest -q
cd apps/web && npm install && npm run dev
```

## Challenges and What's Next
In `infrastructure/seating_workflow.asl.json`, only `SolveSeatingPlan` has a handler (`handler.lambda_handler`), while the validate and persist Lambdas and DynamoDB tables are not yet provisioned in IaC. Next, we will deploy the full Step Functions + DynamoDB stack via SAM/CDK and evaluate Amazon Bedrock for `/api/interpret`.
