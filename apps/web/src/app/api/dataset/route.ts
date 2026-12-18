import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { findMilaapRoot } from "@/lib/repoPaths";

export async function GET() {
  try {
    const repoRoot = findMilaapRoot();
    const datasetPath = path.join(repoRoot, "datasets", "winter_wedding_400.json");
    const raw = fs.readFileSync(datasetPath, "utf-8");
    const data = JSON.parse(raw);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to read dataset" },
      { status: 500 }
    );
  }
}
