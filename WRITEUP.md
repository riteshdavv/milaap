**Repository:** https://github.com/riteshdavv/milaap  
**Demo Video:** [FILL: Demo video URL]

---

# MILAAP — Shaadi Seating Solver

## Problem
Wedding planners and families running large Indian winter weddings face a coupled spatial and combinatorial seating problem. Across 400 guests and 50 tables, everyone competes for heated central tables while elders must stay away from draft-prone windows and entrances. Guests using wheelchairs require accessible tables with step-free corridors, feuding relatives cannot share tables, and families expect to sit together. Spreadsheets break down minutes before doors open when a family RSVPs late: manual edits trigger cascading table-capacity overflows or force dozens of already-seated guests to move.

## What We Built
MILAAP pairs an interactive 3D venue with an exact constraint solver and natural-language rule parsing:

- **3D Venue & Overlays (`apps/web`):** Built with Next.js 15 and React Three Fiber, the 50-table *Royal Winter Pavilion* provides `Normal`, `Winter` (thermal/draft zones: `heated_centre`, `warm_inner`, `near_window`, `near_entrance`), `Access` (`WheelchairRoutePath` step-free corridor routing), and `Seating` modes.
- **CP-SAT Solver & Validator (`services/solver`):** Uses Google OR-Tools CP-SAT with hard constraints for table capacity, conflict separation (`cannot_share_table`), must-sit groups (`must_share_table`), wheelchair/clear-route eligibility, locked seats, and zone exclusions (keeping grandparents off `near_window` and `near_entrance` tables). Soft objectives weight warmth shortfall, stage visibility, group cohesion, proximity, conflict-pair spatial distance (>16 m), and seat-movement penalties. Every solution is checked by an independent validator (`validation.py`), and contradictions surface structured explanations (`diagnostics.py`).
- **Natural-Language Rules (`/api/interpret`):** Translates plain-English requests into typed `ConstraintRule` proposals using **Groq or OpenRouter** (not AWS) with a deterministic keyword fallback, then sanitizes every `guest_id`, `table_id`, and `zone` against the live roster.
- **Late RSVP Re-Solve & Exports:** `LateRsvpModal` adds late guests and re-optimizes while penalizing moves (`WEIGHT_MOVEMENT` 40–250). On the 400-guest scenario (`datasets/winter_wedding_400.json`), the initial solve finishes in 10.7 s (`FEASIBLE`, 0 violations), and a 5-guest late RSVP re-solves in 3.5 s (`OPTIMAL`, 4 existing guests moved, 0 violations). All 9 solver `pytest` tests pass. Planners can import CSVs and export CSV rosters, JSON snapshots, SVG floor plans, and printable plan-and-roster views.

## Where AWS Fits
```text
Next.js (Amplify Gen 3) ──▶ /api/solve ──▶ Lambda Container (OR-Tools CP-SAT)
        │                                          ▲
        └──▶ /api/interpret (Groq/OpenRouter)      │
                                            Step Functions (ASL)
                                     Validate ─▶ Solve ─▶ Persist (DynamoDB + CloudWatch)
```

- **AWS Amplify Hosting (`apps/web/amplify.jsonc`):** Configured with `@aws-amplifygen3/adapter-nextjs` to build and host the Next.js frontend. [FILL: Confirm whether Amplify hosting is deployed live.]
- **AWS Lambda Container (`services/solver/Dockerfile`, `handler.py`):** Built on `public.ecr.aws/lambda/python:3.11` with OR-Tools CP-SAT. `/api/solve` calls `SOLVER_LAMBDA_URL` when configured and falls back to local Python `.venv` locally. [FILL: Confirm whether the Lambda container is deployed and `SOLVER_LAMBDA_URL` is set.]
- **AWS Step Functions (`infrastructure/seating_workflow.asl.json`):** Designed state machine (`LoadAndValidateProblem` → `SolveSeatingPlan` → `CheckSolverOutcome` → `PersistPlanVersion` / `RecordInfeasibleDiagnostics`); mirrored as `workflow_trace` in `/api/solve` and `ArchitectureModal`.
- **Amazon DynamoDB & CloudWatch:** Designed in `seating_workflow.asl.json` (optimistic concurrency `current_plan_version` snapshots) and structured JSON logging in `handler.py`; not yet provisioned via IaC in the repo.

## Challenges and What's Next
In `infrastructure/seating_workflow.asl.json`, only `SolveSeatingPlan` has a handler (`handler.lambda_handler`), while the validate and persist Lambdas and DynamoDB tables are not yet provisioned in IaC. Next, we will deploy the full Step Functions + DynamoDB stack via SAM/CDK and evaluate Amazon Bedrock for `/api/interpret`.
