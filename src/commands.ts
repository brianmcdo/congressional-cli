import {
  listBills,
  getBill,
  getBillSummaries,
  getBillTextVersions,
  getBillActions,
  fetchBillText,
} from "./api";
import { saveBillMarkdown, listSavedBills, formatBillMarkdown } from "./storage";
import type { BillType, FetchBillsOptions } from "./types";
import { BILL_TYPES, BILL_TYPE_LABELS } from "./types";

/**
 * List bills command - fetches and displays recent bills.
 */
export async function cmdListBills(options: {
  congress?: string;
  type?: string;
  limit?: string;
  offset?: string;
  from?: string;
  to?: string;
  sort?: string;
}): Promise<void> {
  const fetchOptions: FetchBillsOptions = {};

  if (options.congress) fetchOptions.congress = parseInt(options.congress, 10);
  if (options.type) {
    const t = options.type.toUpperCase() as BillType;
    if (!BILL_TYPES.includes(t)) {
      console.error(`Invalid bill type: ${options.type}`);
      console.error(`Valid types: ${BILL_TYPES.join(", ")}`);
      process.exit(1);
    }
    fetchOptions.type = t;
  }
  if (options.limit) fetchOptions.limit = parseInt(options.limit, 10);
  if (options.offset) fetchOptions.offset = parseInt(options.offset, 10);
  if (options.from) fetchOptions.fromDateTime = options.from;
  if (options.to) fetchOptions.toDateTime = options.to;
  if (options.sort) {
    fetchOptions.sort = options.sort as FetchBillsOptions["sort"];
  }

  console.log("Fetching bills...\n");

  const { bills, pagination } = await listBills(fetchOptions);

  if (bills.length === 0) {
    console.log("No bills found matching your criteria.");
    return;
  }

  console.log(`Found ${pagination.count} bills (showing ${bills.length}):\n`);

  for (const bill of bills) {
    const type = BILL_TYPE_LABELS[bill.type] || bill.type;
    console.log(`  ${bill.type} ${bill.number} | ${bill.congress}th Congress`);
    console.log(`  ${bill.title}`);
    console.log(`  Latest: ${bill.latestAction.actionDate} - ${bill.latestAction.text}`);
    console.log(`  Updated: ${bill.updateDate}`);
    console.log("");
  }
}

/**
 * Fetch a specific bill, download details, and save as markdown.
 */
export async function cmdFetchBill(
  congress: string,
  type: string,
  number: string,
  options: { text?: boolean; summary?: boolean; actions?: boolean; all?: boolean }
): Promise<void> {
  const congressNum = parseInt(congress, 10);
  const billType = type.toUpperCase() as BillType;
  const billNumber = parseInt(number, 10);

  if (!BILL_TYPES.includes(billType)) {
    console.error(`Invalid bill type: ${type}`);
    console.error(`Valid types: ${BILL_TYPES.join(", ")}`);
    process.exit(1);
  }

  console.log(`Fetching ${billType} ${billNumber} from the ${congressNum}th Congress...\n`);

  const bill = await getBill(congressNum, billType, billNumber);

  console.log(`  Title: ${bill.title}`);
  console.log(`  Sponsor: ${bill.sponsors?.[0]?.fullName ?? "N/A"}`);
  console.log(`  Introduced: ${bill.introducedDate}`);
  console.log(`  Latest Action: ${bill.latestAction.text}`);
  console.log("");

  const fetchAll = options.all ?? true;
  const fetchSummary = options.summary || fetchAll;
  const fetchActions = options.actions || fetchAll;
  const fetchText = options.text || fetchAll;

  let summaries = [];
  let actions = [];
  let billText: string | null = null;

  if (fetchSummary) {
    console.log("  Fetching summaries...");
    summaries = await getBillSummaries(congressNum, billType, billNumber);
    console.log(`  Found ${summaries.length} summary(ies).`);
  }

  if (fetchActions) {
    console.log("  Fetching actions...");
    actions = await getBillActions(congressNum, billType, billNumber);
    console.log(`  Found ${actions.length} action(s).`);
  }

  if (fetchText) {
    console.log("  Fetching bill text...");
    const textVersions = await getBillTextVersions(congressNum, billType, billNumber);
    if (textVersions.length > 0) {
      // Get the latest text version
      const latest = textVersions[0];
      console.log(`  Latest text version: ${latest.type}`);
      billText = await fetchBillText(latest);
      if (billText) {
        console.log(`  Downloaded bill text (${billText.length} chars).`);
      } else {
        console.log("  Could not download bill text.");
      }
    } else {
      console.log("  No text versions available.");
    }
  }

  console.log("\n  Saving to markdown...");
  const filepath = await saveBillMarkdown(bill, summaries, actions, billText);
  console.log(`  Saved: ${filepath}\n`);
}

/**
 * Show the text versions available for a bill.
 */
export async function cmdBillText(
  congress: string,
  type: string,
  number: string,
  options: { version?: string; save?: boolean }
): Promise<void> {
  const congressNum = parseInt(congress, 10);
  const billType = type.toUpperCase() as BillType;
  const billNumber = parseInt(number, 10);

  if (!BILL_TYPES.includes(billType)) {
    console.error(`Invalid bill type: ${type}`);
    process.exit(1);
  }

  console.log(`Fetching text versions for ${billType} ${billNumber} (${congressNum}th Congress)...\n`);

  const textVersions = await getBillTextVersions(congressNum, billType, billNumber);

  if (textVersions.length === 0) {
    console.log("No text versions available for this bill.");
    return;
  }

  console.log(`Found ${textVersions.length} text version(s):\n`);

  for (let i = 0; i < textVersions.length; i++) {
    const tv = textVersions[i];
    console.log(`  [${i + 1}] ${tv.type}`);
    console.log(`      Date: ${tv.date ?? "N/A"}`);
    console.log(`      Formats: ${tv.formats.map((f) => f.type).join(", ")}`);
    console.log("");
  }

  // If a specific version is requested, fetch and display it
  const versionIdx = options.version ? parseInt(options.version, 10) - 1 : 0;
  if (versionIdx >= 0 && versionIdx < textVersions.length) {
    const selected = textVersions[versionIdx];
    console.log(`\nFetching text for version: ${selected.type}...\n`);
    const text = await fetchBillText(selected);
    if (text) {
      if (options.save) {
        const { writeFile } = await import("node:fs/promises");
        const { join } = await import("node:path");
        const filename = `${congressNum}-${billType}-${billNumber}-text-${selected.type.replace(/\s+/g, "_")}.md`;
        const filepath = join(process.cwd(), "bills", filename);
        await writeFile(filepath, `# ${billType} ${billNumber} - ${selected.type}\n\n${text}`, "utf-8");
        console.log(`Saved to: ${filepath}`);
      } else {
        console.log(text);
      }
    } else {
      console.log("Could not fetch bill text.");
    }
  }
}

/**
 * Batch fetch multiple bills from a congress and save them.
 */
export async function cmdSync(options: {
  congress?: string;
  type?: string;
  limit?: string;
  from?: string;
  to?: string;
}): Promise<void> {
  const fetchOptions: FetchBillsOptions = {
    limit: parseInt(options.limit ?? "20", 10),
    sort: "updateDate+desc",
  };

  if (options.congress) fetchOptions.congress = parseInt(options.congress, 10);
  if (options.type) fetchOptions.type = options.type.toUpperCase() as BillType;
  if (options.from) fetchOptions.fromDateTime = options.from;
  if (options.to) fetchOptions.toDateTime = options.to;

  console.log("Syncing bills...\n");

  const { bills, pagination } = await listBills(fetchOptions);

  if (bills.length === 0) {
    console.log("No bills found matching your criteria.");
    return;
  }

  console.log(`Found ${pagination.count} bills. Syncing ${bills.length}...\n`);

  let saved = 0;
  let errors = 0;

  for (const billItem of bills) {
    try {
      process.stdout.write(`  Fetching ${billItem.type} ${billItem.number}...`);
      const bill = await getBill(billItem.congress, billItem.type, parseInt(billItem.number, 10));
      const summaries = await getBillSummaries(billItem.congress, billItem.type, parseInt(billItem.number, 10));
      const actions = await getBillActions(billItem.congress, billItem.type, parseInt(billItem.number, 10));

      const filepath = await saveBillMarkdown(bill, summaries, actions);
      console.log(` saved.`);
      saved++;
    } catch (err: any) {
      console.log(` error: ${err.message}`);
      errors++;
    }
  }

  console.log(`\nSync complete: ${saved} saved, ${errors} errors.`);
}

/**
 * Fetch the latest bills and save them as markdown.
 * A convenience command that lists the most recently updated bills,
 * then downloads each one with summaries and actions.
 */
export async function cmdLatest(options: {
  congress?: string;
  type?: string;
  limit?: string;
  text?: boolean;
}): Promise<void> {
  const limit = parseInt(options.limit ?? "10", 10);
  const fetchOptions: FetchBillsOptions = {
    limit,
    sort: "updateDate+desc",
  };

  if (options.congress) fetchOptions.congress = parseInt(options.congress, 10);
  if (options.type) {
    const t = options.type.toUpperCase() as BillType;
    if (!BILL_TYPES.includes(t)) {
      console.error(`Invalid bill type: ${options.type}`);
      console.error(`Valid types: ${BILL_TYPES.join(", ")}`);
      process.exit(1);
    }
    fetchOptions.type = t;
  }

  console.log(`Fetching the ${limit} latest bills...\n`);

  const { bills, pagination } = await listBills(fetchOptions);

  if (bills.length === 0) {
    console.log("No bills found.");
    return;
  }

  console.log(`Found ${pagination.count} total. Downloading ${bills.length} latest...\n`);

  let saved = 0;
  let errors = 0;
  const includeText = options.text ?? false;

  for (const billItem of bills) {
    try {
      process.stdout.write(`  ${billItem.type} ${billItem.number} - ${billItem.title.slice(0, 60)}...`);

      const bill = await getBill(billItem.congress, billItem.type, parseInt(billItem.number, 10));
      const summaries = await getBillSummaries(billItem.congress, billItem.type, parseInt(billItem.number, 10));
      const actions = await getBillActions(billItem.congress, billItem.type, parseInt(billItem.number, 10));

      let billText: string | null = null;
      if (includeText) {
        const textVersions = await getBillTextVersions(billItem.congress, billItem.type, parseInt(billItem.number, 10));
        if (textVersions.length > 0) {
          billText = await fetchBillText(textVersions[0]);
        }
      }

      await saveBillMarkdown(bill, summaries, actions, billText);
      console.log(" saved.");
      saved++;
    } catch (err: any) {
      console.log(` error: ${err.message}`);
      errors++;
    }
  }

  console.log(`\nDone: ${saved} saved, ${errors} errors.`);
}

/**
 * List locally saved bill markdown files.
 */
export async function cmdSaved(): Promise<void> {
  const savedBills = await listSavedBills();

  if (savedBills.length === 0) {
    console.log("No saved bills found. Use 'fetch' or 'sync' to download bills.");
    return;
  }

  console.log("Saved bills:\n");

  for (const group of savedBills) {
    console.log(`  ${group.congress}/`);
    for (const file of group.files) {
      console.log(`    ${file}`);
    }
    console.log("");
  }
}
