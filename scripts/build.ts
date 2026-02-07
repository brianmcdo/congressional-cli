/**
 * Build script: bundles index.ts into a single dist/index.js file
 * targeting Node.js, with a shebang prepended for CLI usage.
 */
import { readFileSync, writeFileSync, chmodSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const SHEBANG = "#!/usr/bin/env node\n";
const OUTDIR = "dist";
const OUTFILE = join(OUTDIR, "index.js");

async function build() {
  console.log("Building congressional-cli...\n");

  // 1. Bundle with Bun
  const result = await Bun.build({
    entrypoints: ["./index.ts"],
    outdir: OUTDIR,
    target: "node",
    format: "esm",
    minify: false, // Keep readable for debugging
  });

  if (!result.success) {
    console.error("Build failed:");
    for (const log of result.logs) {
      console.error(log);
    }
    process.exit(1);
  }

  // 2. Prepend shebang to the output
  const bundled = readFileSync(OUTFILE, "utf-8");
  if (!bundled.startsWith("#!")) {
    writeFileSync(OUTFILE, SHEBANG + bundled, "utf-8");
  }

  // 3. Make it executable
  chmodSync(OUTFILE, 0o755);

  // 4. Report
  const stat = Bun.file(OUTFILE);
  const sizeKB = (stat.size / 1024).toFixed(1);
  console.log(`  Output: ${OUTFILE} (${sizeKB} KB)`);
  console.log("  Done.\n");
}

build();
