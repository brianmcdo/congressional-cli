import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir, platform } from "node:os";

// ─── Types ──────────────────────────────────────────────────────────

export interface GlobalConfig {
  api_key?: string;
  output_dir?: string;
}

// ─── Runtime overrides (set from CLI args) ──────────────────────────

let runtimeApiKey: string | undefined;
let runtimeOutputDir: string | undefined;

/**
 * Set runtime overrides from CLI arguments.
 * These take highest priority over all other config sources.
 */
export function setRuntimeOverrides(overrides: { apiKey?: string; outputDir?: string }): void {
  if (overrides.apiKey) runtimeApiKey = overrides.apiKey;
  if (overrides.outputDir) runtimeOutputDir = overrides.outputDir;
}

/**
 * Clear runtime overrides. Useful for testing.
 */
export function clearRuntimeOverrides(): void {
  runtimeApiKey = undefined;
  runtimeOutputDir = undefined;
}

// ─── Config directory (platform-aware) ──────────────────────────────

/**
 * Get the platform-appropriate config directory.
 *   macOS:   ~/.config/congressional-cli/
 *   Linux:   $XDG_CONFIG_HOME/congressional-cli/ or ~/.config/congressional-cli/
 *   Windows: %APPDATA%/congressional-cli/
 */
export function getConfigDir(): string {
  const os = platform();

  if (os === "win32") {
    const appData = process.env.APPDATA ?? join(homedir(), "AppData", "Roaming");
    return join(appData, "congressional-cli");
  }

  // macOS and Linux: respect XDG_CONFIG_HOME, fall back to ~/.config
  const xdgConfig = process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config");
  return join(xdgConfig, "congressional-cli");
}

/**
 * Get the full path to the config file.
 */
export function getConfigPath(): string {
  return join(getConfigDir(), "config.json");
}

// ─── Read / Write global config ─────────────────────────────────────

/**
 * Load the global config file. Returns empty config if file doesn't exist.
 */
export function loadConfig(): GlobalConfig {
  try {
    const raw = readFileSync(getConfigPath(), "utf-8");
    return JSON.parse(raw) as GlobalConfig;
  } catch {
    return {};
  }
}

/**
 * Save config values to the global config file.
 * Merges with existing config so you can update individual fields.
 */
export function saveConfig(updates: Partial<GlobalConfig>): void {
  const existing = loadConfig();
  const merged = { ...existing, ...updates };

  const dir = getConfigDir();
  mkdirSync(dir, { recursive: true });
  writeFileSync(getConfigPath(), JSON.stringify(merged, null, 2) + "\n", "utf-8");
}

// ─── Config Resolution ──────────────────────────────────────────────
// Priority: CLI args > Environment variables > Global config file > defaults

/**
 * Resolve the API key from all config sources.
 * Priority: --api-key flag > CONGRESSIONAL_API_KEY env var > global config file
 */
export function resolveApiKey(): string {
  // 1. CLI argument
  if (runtimeApiKey) return runtimeApiKey;

  // 2. Environment variable
  if (process.env.CONGRESSIONAL_API_KEY) return process.env.CONGRESSIONAL_API_KEY;

  // 3. Global config file
  const config = loadConfig();
  if (config.api_key) return config.api_key;

  throw new Error(
    "API key not found. Set it up using one of these methods:\n" +
      "  1. Run: congressional-cli setup\n" +
      "  2. Pass --api-key <key> flag\n" +
      "  3. Set CONGRESSIONAL_API_KEY environment variable\n\n" +
      "Sign up for a key at: https://api.congress.gov/sign-up/"
  );
}

/**
 * Resolve the output directory from all config sources.
 * Priority: --output-dir flag > global config file > ./bills
 */
export function resolveOutputDir(): string {
  // 1. CLI argument
  if (runtimeOutputDir) return runtimeOutputDir;

  // 2. Global config file
  const config = loadConfig();
  if (config.output_dir) return config.output_dir;

  // 3. Default: ./bills in the current working directory
  return join(process.cwd(), "bills");
}
