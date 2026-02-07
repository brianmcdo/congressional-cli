import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { $ } from "bun";

/**
 * CLI integration tests that run the actual CLI binary.
 * These test the full end-to-end behavior of the CLI.
 */

const CLI = "bun ./index.ts";
const cwd = import.meta.dir + "/../..";

describe("CLI end-to-end", () => {
  describe("help and version", () => {
    test("displays help with --help flag", async () => {
      const result = await $`${CLI.split(" ")} --help`.cwd(cwd).text();

      expect(result).toContain("congressional-cli");
      expect(result).toContain("Pull congressional bills");
      expect(result).toContain("list");
      expect(result).toContain("fetch");
      expect(result).toContain("text");
      expect(result).toContain("sync");
      expect(result).toContain("saved");
      expect(result).toContain("setup");
      expect(result).toContain("config");
      // Global options
      expect(result).toContain("--api-key");
      expect(result).toContain("--output-dir");
    });

    test("displays version with -V flag", async () => {
      const result = await $`${CLI.split(" ")} -V`.cwd(cwd).text();

      expect(result.trim()).toBe("1.0.0");
    });
  });

  describe("list command", () => {
    test("displays help for list command", async () => {
      const result = await $`${CLI.split(" ")} list --help`.cwd(cwd).text();

      expect(result).toContain("List recent congressional bills");
      expect(result).toContain("--congress");
      expect(result).toContain("--type");
      expect(result).toContain("--limit");
      expect(result).toContain("--offset");
      expect(result).toContain("--from");
      expect(result).toContain("--to");
      expect(result).toContain("--sort");
    });
  });

  describe("fetch command", () => {
    test("displays help for fetch command", async () => {
      const result = await $`${CLI.split(" ")} fetch --help`.cwd(cwd).text();

      expect(result).toContain("Fetch a specific bill");
      expect(result).toContain("<congress>");
      expect(result).toContain("<type>");
      expect(result).toContain("<number>");
    });
  });

  describe("text command", () => {
    test("displays help for text command", async () => {
      const result = await $`${CLI.split(" ")} text --help`.cwd(cwd).text();

      expect(result).toContain("View text versions");
      expect(result).toContain("--version");
      expect(result).toContain("--save");
    });
  });

  describe("sync command", () => {
    test("displays help for sync command", async () => {
      const result = await $`${CLI.split(" ")} sync --help`.cwd(cwd).text();

      expect(result).toContain("Batch download bills");
      expect(result).toContain("--congress");
      expect(result).toContain("--type");
      expect(result).toContain("--limit");
    });
  });

  describe("saved command", () => {
    test("displays help for saved command", async () => {
      const result = await $`${CLI.split(" ")} saved --help`.cwd(cwd).text();

      expect(result).toContain("List locally saved bill");
    });

    test("runs saved command successfully", async () => {
      const proc = Bun.spawn(["bun", "./index.ts", "saved"], {
        cwd,
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, CONGRESSIONAL_API_KEY: "test-key" },
      });

      const stdout = await new Response(proc.stdout).text();
      const exitCode = await proc.exited;

      expect(exitCode).toBe(0);
      // Should either show saved bills or say no saved bills
      expect(stdout.length).toBeGreaterThan(0);
    });
  });

  describe("setup command", () => {
    test("displays help for setup command", async () => {
      const result = await $`${CLI.split(" ")} setup --help`.cwd(cwd).text();

      expect(result).toContain("Interactive wizard");
      expect(result).toContain("API key");
    });
  });

  describe("config command", () => {
    test("displays help for config command", async () => {
      const result = await $`${CLI.split(" ")} config --help`.cwd(cwd).text();

      expect(result).toContain("Show current configuration");
    });

    test("runs config command and shows config info", async () => {
      const proc = Bun.spawn(["bun", "./index.ts", "config"], {
        cwd,
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, CONGRESSIONAL_API_KEY: "test-key-for-config" },
      });

      const stdout = await new Response(proc.stdout).text();
      const exitCode = await proc.exited;

      expect(exitCode).toBe(0);
      expect(stdout).toContain("configuration");
      expect(stdout).toContain("Config file:");
      expect(stdout).toContain("Resolution priority");
    });
  });

  describe("global options", () => {
    test("--api-key is accepted as a global option", async () => {
      const proc = Bun.spawn(
        ["bun", "./index.ts", "--api-key", "test-global-key", "saved"],
        { cwd, stdout: "pipe", stderr: "pipe" }
      );

      const exitCode = await proc.exited;
      expect(exitCode).toBe(0);
    });

    test("--output-dir is accepted as a global option", async () => {
      const proc = Bun.spawn(
        ["bun", "./index.ts", "--output-dir", "/tmp/test-bills", "--api-key", "k", "saved"],
        { cwd, stdout: "pipe", stderr: "pipe" }
      );

      const stdout = await new Response(proc.stdout).text();
      const exitCode = await proc.exited;

      expect(exitCode).toBe(0);
    });
  });

  describe("error handling", () => {
    test("exits with error for unknown command", async () => {
      const proc = Bun.spawn(["bun", "./index.ts", "nonexistent"], {
        cwd,
        stdout: "pipe",
        stderr: "pipe",
      });

      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;

      expect(exitCode).not.toBe(0);
      expect(stderr).toContain("unknown command");
    });

    test("exits with error when fetch is missing arguments", async () => {
      const proc = Bun.spawn(["bun", "./index.ts", "fetch"], {
        cwd,
        stdout: "pipe",
        stderr: "pipe",
      });

      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;

      expect(exitCode).not.toBe(0);
      expect(stderr).toContain("missing required argument");
    });

    test("exits with error when text is missing arguments", async () => {
      const proc = Bun.spawn(["bun", "./index.ts", "text"], {
        cwd,
        stdout: "pipe",
        stderr: "pipe",
      });

      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;

      expect(exitCode).not.toBe(0);
      expect(stderr).toContain("missing required argument");
    });
  });
});
