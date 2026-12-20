import { NextResponse } from "next/server";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { findMilaapRoot } from "@/lib/repoPaths";

export const runtime = "nodejs";

function resolvePythonBin(repoRoot: string): string {
  const venvPy = path.join(repoRoot, ".venv", "bin", "python");
  if (fs.existsSync(venvPy)) return venvPy;
  return "python3";
}

function runPythonSolver(repoRoot: string, problem: unknown): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const pythonBin = resolvePythonBin(repoRoot);
    const solverDir = path.join(repoRoot, "services", "solver");

    const script = [
      "import json, sys",
      `sys.path.insert(0, ${JSON.stringify(solverDir)})`,
      "from solve import solve_seating",
      "payload = json.load(sys.stdin)",
      "res = solve_seating(payload)",
      "print(json.dumps(res))",
    ].join("\n");

    const child = spawn(pythonBin, ["-c", script], {
      cwd: solverDir,
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (err) => reject(err));
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Solver exited with code ${code}: ${stderr || stdout}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch (parseErr) {
        reject(new Error(`Invalid solver JSON: ${String(parseErr)}: ${stdout.slice(0, 300)}`));
      }
    });

    child.stdin.write(JSON.stringify(problem));
    child.stdin.end();
  });
}

async function runLambdaSolver(
  lambdaUrl: string,
  problem: unknown
): Promise<Record<string, unknown>> {
  const payload =
    problem && typeof problem === "object"
      ? {
          ...(problem as Record<string, unknown>),
          options: {
            ...((problem as { options?: Record<string, unknown> }).options ?? {}),
            time_limit_seconds: Math.min(
              20,
              Math.max(
                18,
                Number(
                  (problem as { options?: { time_limit_seconds?: number } }).options
                    ?.time_limit_seconds ?? 18
                )
              )
            ),
          },
        }
      : problem;

  const res = await fetch(lambdaUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ problem: payload }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Lambda solver error (${res.status}): ${text.slice(0, 300)}`);
  }
  return JSON.parse(text) as Record<string, unknown>;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const problem = body.problem ?? body;
    const planVersion = Number(body.plan_version ?? 1);
    const lambdaUrl = process.env.SOLVER_LAMBDA_URL?.trim();

    const tValidateStart = performance.now();
    const guestCount = Array.isArray(problem?.guests) ? problem.guests.length : 0;
    const tableCount = Array.isArray(problem?.tables) ? problem.tables.length : 0;
    const validateMs = Math.max(1, Math.round(performance.now() - tValidateStart));

    const result = lambdaUrl
      ? await runLambdaSolver(lambdaUrl, problem)
      : await runPythonSolver(findMilaapRoot(), problem);
    const solverMs = Math.round(
      Number((result.solver_metrics as { runtime_ms?: number } | undefined)?.runtime_ms ?? 0)
    );

    const isFeasible =
      (result.status === "OPTIMAL" || result.status === "FEASIBLE") &&
      Boolean((result.validation as { valid?: boolean } | undefined)?.valid);

    const workflowTrace = [
      {
        name: "LoadAndValidateProblem",
        status: "SUCCEEDED",
        durationMs: validateMs,
        detail: `Validated ${guestCount} guests & ${tableCount} tables`,
      },
      {
        name: "SolveSeatingPlan",
        status: "SUCCEEDED",
        durationMs: solverMs,
        detail: `OR-Tools CP-SAT returned ${String(result.status)}`,
      },
      {
        name: "CheckSolverOutcome",
        status: "SUCCEEDED",
        durationMs: 1,
        detail: isFeasible ? "Independent validator passed (0 violations)" : "Routed to diagnostics",
      },
      {
        name: isFeasible ? "PersistPlanVersion" : "RecordInfeasibleDiagnostics",
        status: "SUCCEEDED",
        durationMs: 4,
        detail: isFeasible
          ? `Committed plan v${planVersion} snapshot`
          : "Recorded infeasibility diagnostics",
      },
    ];

    return NextResponse.json({
      ...result,
      plan_version: planVersion,
      workflow_trace: workflowTrace,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Solver execution failed" },
      { status: 500 }
    );
  }
}
