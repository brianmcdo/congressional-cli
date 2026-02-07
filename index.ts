#!/usr/bin/env node

import { Command } from "commander";
import { cmdListBills, cmdFetchBill, cmdBillText, cmdSync, cmdLatest, cmdSaved } from "./src/commands";
import { cmdSetup, cmdConfigShow } from "./src/setup";
import { setRuntimeOverrides } from "./src/config";
import { BILL_TYPES } from "./src/types";

const program = new Command();

program
  .name("congressional-cli")
  .description("Pull congressional bills from Congress.gov and store them as markdown files for AI agents")
  .version("1.0.0")
  .option("--api-key <key>", "Congress.gov API key (overrides env and config)")
  .option("--output-dir <path>", "Output directory for bill markdown files (overrides config)")
  .hook("preAction", (thisCommand) => {
    const opts = thisCommand.opts();
    setRuntimeOverrides({
      apiKey: opts.apiKey,
      outputDir: opts.outputDir,
    });
  });

// --- setup ---
program
  .command("setup")
  .description("Interactive wizard to configure API key and output directory")
  .action(cmdSetup);

// --- config ---
program
  .command("config")
  .description("Show current configuration and where values are resolved from")
  .action(cmdConfigShow);

// --- list ---
program
  .command("list")
  .description("List recent congressional bills")
  .option("-c, --congress <number>", "Filter by congress number (e.g. 118)")
  .option("-t, --type <type>", `Filter by bill type (${BILL_TYPES.join(", ")})`)
  .option("-l, --limit <number>", "Number of results to return (max 250)", "20")
  .option("-o, --offset <number>", "Offset for pagination")
  .option("--from <datetime>", "Filter bills updated from this date (YYYY-MM-DDT00:00:00Z)")
  .option("--to <datetime>", "Filter bills updated to this date (YYYY-MM-DDT00:00:00Z)")
  .option("--sort <order>", "Sort order: updateDate+asc or updateDate+desc", "updateDate+desc")
  .action(cmdListBills);

// --- fetch ---
program
  .command("fetch <congress> <type> <number>")
  .description("Fetch a specific bill and save as markdown (e.g. fetch 118 HR 1)")
  .option("--no-text", "Skip fetching bill text")
  .option("--no-summary", "Skip fetching summaries")
  .option("--no-actions", "Skip fetching actions")
  .option("--no-all", "Only fetch basic bill info")
  .action(cmdFetchBill);

// --- text ---
program
  .command("text <congress> <type> <number>")
  .description("View text versions of a bill")
  .option("-v, --version <number>", "Text version number to display (1-based)")
  .option("-s, --save", "Save the text to a file")
  .action(cmdBillText);

// --- sync ---
program
  .command("sync")
  .description("Batch download bills to markdown files")
  .option("-c, --congress <number>", "Filter by congress number")
  .option("-t, --type <type>", "Filter by bill type")
  .option("-l, --limit <number>", "Number of bills to sync (max 250)", "20")
  .option("--from <datetime>", "Filter bills updated from this date")
  .option("--to <datetime>", "Filter bills updated to this date")
  .action(cmdSync);

// --- latest ---
program
  .command("latest")
  .description("Fetch the latest bills and save them as markdown")
  .option("-c, --congress <number>", "Filter by congress number")
  .option("-t, --type <type>", "Filter by bill type")
  .option("-l, --limit <number>", "Number of latest bills to fetch (max 250)", "10")
  .option("--text", "Also download full bill text (slower)")
  .action(cmdLatest);

// --- saved ---
program
  .command("saved")
  .description("List locally saved bill markdown files")
  .action(cmdSaved);

program.parse();
