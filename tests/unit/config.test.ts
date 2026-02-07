import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  getConfigDir,
  getConfigPath,
  loadConfig,
  saveConfig,
  resolveApiKey,
  resolveOutputDir,
  setRuntimeOverrides,
  clearRuntimeOverrides,
} from "../../src/config";

// ─── Config Directory Resolution ────────────────────────────────────

describe("getConfigDir", () => {
  const originalXDG = process.env.XDG_CONFIG_HOME;

  afterEach(() => {
    if (originalXDG) {
      process.env.XDG_CONFIG_HOME = originalXDG;
    } else {
      delete process.env.XDG_CONFIG_HOME;
    }
  });

  test("returns a path ending in congressional-cli", () => {
    const dir = getConfigDir();
    expect(dir).toEndWith("congressional-cli");
  });

  test("respects XDG_CONFIG_HOME on unix", () => {
    process.env.XDG_CONFIG_HOME = "/tmp/custom-config";
    const dir = getConfigDir();

    // On macOS/Linux, should use XDG path
    if (process.platform !== "win32") {
      expect(dir).toBe("/tmp/custom-config/congressional-cli");
    }
  });

  test("falls back to ~/.config when XDG_CONFIG_HOME is not set", () => {
    delete process.env.XDG_CONFIG_HOME;
    const dir = getConfigDir();

    if (process.platform !== "win32") {
      expect(dir).toContain(".config/congressional-cli");
    }
  });
});

describe("getConfigPath", () => {
  test("returns path to config.json", () => {
    const path = getConfigPath();
    expect(path).toEndWith("config.json");
    expect(path).toContain("congressional-cli");
  });
});

// ─── Load / Save Config ─────────────────────────────────────────────

describe("loadConfig and saveConfig", () => {
  const TEST_CONFIG_DIR = join(tmpdir(), `congressional-cli-test-${Date.now()}`);
  const originalXDG = process.env.XDG_CONFIG_HOME;

  beforeEach(() => {
    // Point config to a temp directory
    process.env.XDG_CONFIG_HOME = TEST_CONFIG_DIR;
  });

  afterEach(() => {
    // Clean up
    try {
      rmSync(join(TEST_CONFIG_DIR, "congressional-cli"), { recursive: true, force: true });
    } catch {}
    if (originalXDG) {
      process.env.XDG_CONFIG_HOME = originalXDG;
    } else {
      delete process.env.XDG_CONFIG_HOME;
    }
  });

  test("loadConfig returns empty object when no config file exists", () => {
    const config = loadConfig();
    expect(config).toEqual({});
  });

  test("saveConfig creates config file and directory", () => {
    saveConfig({ api_key: "test-key-123" });

    const configPath = getConfigPath();
    expect(existsSync(configPath)).toBe(true);

    const raw = readFileSync(configPath, "utf-8");
    const parsed = JSON.parse(raw);
    expect(parsed.api_key).toBe("test-key-123");
  });

  test("saveConfig merges with existing config", () => {
    saveConfig({ api_key: "key-1" });
    saveConfig({ output_dir: "/some/path" });

    const config = loadConfig();
    expect(config.api_key).toBe("key-1");
    expect(config.output_dir).toBe("/some/path");
  });

  test("saveConfig overwrites existing values", () => {
    saveConfig({ api_key: "old-key" });
    saveConfig({ api_key: "new-key" });

    const config = loadConfig();
    expect(config.api_key).toBe("new-key");
  });

  test("loadConfig reads saved config", () => {
    saveConfig({ api_key: "read-test", output_dir: "/bills/here" });

    const config = loadConfig();
    expect(config.api_key).toBe("read-test");
    expect(config.output_dir).toBe("/bills/here");
  });

  test("config.json is valid JSON with formatting", () => {
    saveConfig({ api_key: "formatted" });

    const raw = readFileSync(getConfigPath(), "utf-8");
    // Should be indented (pretty-printed)
    expect(raw).toContain("  ");
    // Should end with newline
    expect(raw).toEndWith("\n");
  });
});

// ─── API Key Resolution ─────────────────────────────────────────────

describe("resolveApiKey", () => {
  const TEST_CONFIG_DIR = join(tmpdir(), `congressional-cli-test-key-${Date.now()}`);
  const originalXDG = process.env.XDG_CONFIG_HOME;
  const originalApiKey = process.env.CONGRESSIONAL_API_KEY;

  beforeEach(() => {
    process.env.XDG_CONFIG_HOME = TEST_CONFIG_DIR;
    delete process.env.CONGRESSIONAL_API_KEY;
    clearRuntimeOverrides();
  });

  afterEach(() => {
    try {
      rmSync(join(TEST_CONFIG_DIR, "congressional-cli"), { recursive: true, force: true });
    } catch {}
    if (originalXDG) {
      process.env.XDG_CONFIG_HOME = originalXDG;
    } else {
      delete process.env.XDG_CONFIG_HOME;
    }
    if (originalApiKey) {
      process.env.CONGRESSIONAL_API_KEY = originalApiKey;
    } else {
      delete process.env.CONGRESSIONAL_API_KEY;
    }
    clearRuntimeOverrides();
  });

  test("CLI arg takes highest priority", () => {
    process.env.CONGRESSIONAL_API_KEY = "env-key";
    saveConfig({ api_key: "config-key" });
    setRuntimeOverrides({ apiKey: "cli-key" });

    expect(resolveApiKey()).toBe("cli-key");
  });

  test("env var takes priority over config file", () => {
    process.env.CONGRESSIONAL_API_KEY = "env-key";
    saveConfig({ api_key: "config-key" });

    expect(resolveApiKey()).toBe("env-key");
  });

  test("config file is used when no CLI arg or env var", () => {
    saveConfig({ api_key: "config-key" });

    expect(resolveApiKey()).toBe("config-key");
  });

  test("throws when no API key available from any source", () => {
    expect(() => resolveApiKey()).toThrow("API key not found");
  });

  test("error message includes setup instructions", () => {
    try {
      resolveApiKey();
    } catch (e: any) {
      expect(e.message).toContain("congressional-cli setup");
      expect(e.message).toContain("--api-key");
      expect(e.message).toContain("CONGRESSIONAL_API_KEY");
      expect(e.message).toContain("api.congress.gov/sign-up");
    }
  });
});

// ─── Output Directory Resolution ────────────────────────────────────

describe("resolveOutputDir", () => {
  const TEST_CONFIG_DIR = join(tmpdir(), `congressional-cli-test-dir-${Date.now()}`);
  const originalXDG = process.env.XDG_CONFIG_HOME;

  beforeEach(() => {
    process.env.XDG_CONFIG_HOME = TEST_CONFIG_DIR;
    clearRuntimeOverrides();
  });

  afterEach(() => {
    try {
      rmSync(join(TEST_CONFIG_DIR, "congressional-cli"), { recursive: true, force: true });
    } catch {}
    if (originalXDG) {
      process.env.XDG_CONFIG_HOME = originalXDG;
    } else {
      delete process.env.XDG_CONFIG_HOME;
    }
    clearRuntimeOverrides();
  });

  test("CLI arg takes highest priority", () => {
    saveConfig({ output_dir: "/config/bills" });
    setRuntimeOverrides({ outputDir: "/cli/bills" });

    expect(resolveOutputDir()).toBe("/cli/bills");
  });

  test("config file is used when no CLI arg", () => {
    saveConfig({ output_dir: "/config/bills" });

    expect(resolveOutputDir()).toBe("/config/bills");
  });

  test("defaults to ./bills when no config", () => {
    const result = resolveOutputDir();

    expect(result).toEndWith("bills");
    expect(result).toContain(process.cwd());
  });
});

// ─── Runtime Overrides ──────────────────────────────────────────────

describe("setRuntimeOverrides / clearRuntimeOverrides", () => {
  const originalApiKey = process.env.CONGRESSIONAL_API_KEY;
  const TEST_CONFIG_DIR = join(tmpdir(), `congressional-cli-test-rt-${Date.now()}`);
  const originalXDG = process.env.XDG_CONFIG_HOME;

  beforeEach(() => {
    process.env.XDG_CONFIG_HOME = TEST_CONFIG_DIR;
    delete process.env.CONGRESSIONAL_API_KEY;
    clearRuntimeOverrides();
  });

  afterEach(() => {
    try {
      rmSync(join(TEST_CONFIG_DIR, "congressional-cli"), { recursive: true, force: true });
    } catch {}
    if (originalXDG) {
      process.env.XDG_CONFIG_HOME = originalXDG;
    } else {
      delete process.env.XDG_CONFIG_HOME;
    }
    if (originalApiKey) {
      process.env.CONGRESSIONAL_API_KEY = originalApiKey;
    } else {
      delete process.env.CONGRESSIONAL_API_KEY;
    }
    clearRuntimeOverrides();
  });

  test("setRuntimeOverrides sets API key", () => {
    saveConfig({ api_key: "config-key" });
    setRuntimeOverrides({ apiKey: "runtime-key" });

    expect(resolveApiKey()).toBe("runtime-key");
  });

  test("setRuntimeOverrides sets output dir", () => {
    setRuntimeOverrides({ outputDir: "/custom/output" });

    expect(resolveOutputDir()).toBe("/custom/output");
  });

  test("clearRuntimeOverrides removes overrides", () => {
    setRuntimeOverrides({ apiKey: "runtime-key", outputDir: "/custom" });
    clearRuntimeOverrides();

    // API key should throw since we deleted env var and have no config
    expect(() => resolveApiKey()).toThrow();
    // Output dir should fall back to default
    expect(resolveOutputDir()).toEndWith("bills");
  });

  test("partial overrides work (only apiKey)", () => {
    setRuntimeOverrides({ apiKey: "only-key" });

    expect(resolveApiKey()).toBe("only-key");
    expect(resolveOutputDir()).toEndWith("bills"); // default
  });

  test("partial overrides work (only outputDir)", () => {
    setRuntimeOverrides({ outputDir: "/only-dir" });

    expect(resolveOutputDir()).toBe("/only-dir");
    expect(() => resolveApiKey()).toThrow(); // no key set
  });
});
