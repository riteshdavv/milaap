import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { findMilaapRoot } from "@/lib/repoPaths";
import bundledDataset from "@/data/winter_wedding_400.json";

export async function GET() {
  try {
    try {
      const repoRoot = findMilaapRoot();
      const datasetPath = path.join(repoRoot, "datasets", "winter_wedding_400.json");
      if (fs.existsSync(datasetPath)) {
        const raw = fs.readFileSync(datasetPath, "utf-8");
        return NextResponse.json(JSON.parse(raw));
      }
    } catch {
      // Serverless deployment without repo root: fall back to bundled dataset.
    }
    return NextResponse.json(bundledDataset);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to read dataset" },
      { status: 500 }
    );
  }
}
