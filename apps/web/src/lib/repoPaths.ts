import fs from "node:fs";
import path from "node:path";

export function findMilaapRoot(): string {
  const candidates = [
    process.cwd(),
    path.resolve(process.cwd(), ".."),
    path.resolve(process.cwd(), "..", ".."),
    "/Users/ritesh/.gemini/antigravity/scratch/milaap",
  ];

  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, "datasets", "winter_wedding_400.json")) &&
      fs.existsSync(path.join(dir, "services", "solver", "solve.py"))
    ) {
      return dir;
    }
  }

  throw new Error(
    `Could not locate MILAAP repo root from cwd=${process.cwd()}`
  );
}
