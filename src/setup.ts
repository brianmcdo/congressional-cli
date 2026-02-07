import { createInterface } from "node:readline";
import { loadConfig, saveConfig, getConfigPath, getConfigDir } from "./config";

/**
 * Prompt the user for input with an optional default value.
 */
function prompt(question: string, defaultValue?: string): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const suffix = defaultValue ? ` (${defaultValue})` : "";

  return new Promise((resolve) => {
    rl.question(`${question}${suffix}: `, (answer) => {
      rl.close();
      resolve(answer.trim() || defaultValue || "");
    });
  });
}

/**
 * Mask an API key for display, showing only last 4 characters.
 */
function maskKey(key: string): string {
  if (key.length <= 4) return "****";
  return "•".repeat(key.length - 4) + key.slice(-4);
}

/**
 * Interactive setup wizard for configuring the CLI.
 */
export async function cmdSetup(): Promise<void> {
  const existing = loadConfig();

  console.log("");
  console.log("  congressional-cli setup");
  console.log("  ─────────────────────────────────────");
  console.log("");
  console.log(`  Config location: ${getConfigPath()}`);
  console.log("");

  // ── API Key ───────────────────────────────────────────────────

  if (existing.api_key) {
    console.log(`  Current API key: ${maskKey(existing.api_key)}`);
  } else {
    console.log("  No API key configured.");
    console.log("  Sign up at: https://api.congress.gov/sign-up/");
  }
  console.log("");

  const apiKey = await prompt(
    "  Enter your Congress.gov API key",
    existing.api_key
  );

  if (!apiKey) {
    console.log("\n  Skipping API key (no value entered).");
  }

  // ── Output Directory ──────────────────────────────────────────

  console.log("");
  if (existing.output_dir) {
    console.log(`  Current output directory: ${existing.output_dir}`);
  } else {
    console.log("  No global output directory set (defaults to ./bills).");
  }
  console.log("");

  const outputDir = await prompt(
    "  Enter global output directory for bills",
    existing.output_dir || ""
  );

  // ── Save ──────────────────────────────────────────────────────

  const updates: Record<string, string> = {};
  if (apiKey) updates.api_key = apiKey;
  if (outputDir) updates.output_dir = outputDir;

  if (Object.keys(updates).length === 0) {
    console.log("\n  No changes made.");
    return;
  }

  saveConfig(updates);

  console.log("");
  console.log("  Configuration saved!");
  console.log(`  Config file: ${getConfigPath()}`);
  console.log("");

  if (updates.api_key) {
    console.log(`  API key:      ${maskKey(updates.api_key)}`);
  }
  if (updates.output_dir) {
    console.log(`  Output dir:   ${updates.output_dir}`);
  }

  console.log("");
}

/**
 * Display the current configuration and where values are resolved from.
 */
export async function cmdConfigShow(): Promise<void> {
  const config = loadConfig();

  console.log("");
  console.log("  congressional-cli configuration");
  console.log("  ─────────────────────────────────────");
  console.log("");
  console.log(`  Config file: ${getConfigPath()}`);
  console.log(`  Config dir:  ${getConfigDir()}`);
  console.log("");

  // API Key
  const envKey = process.env.CONGRESSIONAL_API_KEY;
  if (config.api_key) {
    console.log(`  API key (config):  ${maskKey(config.api_key)}`);
  }
  if (envKey) {
    console.log(`  API key (env):     ${maskKey(envKey)}`);
  }
  if (!config.api_key && !envKey) {
    console.log("  API key:           not set");
  }

  console.log("");

  // Output Directory
  if (config.output_dir) {
    console.log(`  Output dir (config):  ${config.output_dir}`);
  } else {
    console.log("  Output dir:           ./bills (default)");
  }

  console.log("");
  console.log("  Resolution priority: CLI flags > env vars (.env) > global config");
  console.log("");
}
