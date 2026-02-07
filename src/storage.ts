import { mkdir, writeFile, readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { BillDetail, BillSummary, BillAction, TextVersion, BillType } from "./types";
import { BILL_TYPE_LABELS } from "./types";
import { resolveOutputDir } from "./config";

/**
 * Get the resolved bills output directory.
 */
function getBillsDir(): string {
  return resolveOutputDir();
}

/**
 * Ensure the bills output directory exists.
 */
async function ensureBillsDir(subdir?: string): Promise<string> {
  const billsDir = getBillsDir();
  const dir = subdir ? join(billsDir, subdir) : billsDir;
  await mkdir(dir, { recursive: true });
  return dir;
}

/**
 * Generate a filename for a bill markdown file.
 */
function billFilename(congress: number, type: BillType, number: string | number): string {
  return `${congress}-${type}-${number}.md`;
}

/**
 * Generate a directory name for organizing bills by congress.
 */
function congressDir(congress: number): string {
  return `${congress}th-congress`;
}

/**
 * Format a bill detail into a markdown document.
 */
export function formatBillMarkdown(
  bill: BillDetail,
  summaries: BillSummary[] = [],
  actions: BillAction[] = [],
  billText: string | null = null
): string {
  const lines: string[] = [];

  // YAML frontmatter
  lines.push("---");
  lines.push(`congress: ${bill.congress}`);
  lines.push(`bill_type: "${bill.type}"`);
  lines.push(`bill_number: "${bill.number}"`);
  lines.push(`title: "${bill.title.replace(/"/g, '\\"')}"`);
  lines.push(`introduced_date: "${bill.introducedDate}"`);
  lines.push(`origin_chamber: "${bill.originChamber}"`);

  if (bill.sponsors?.length) {
    lines.push(`sponsor: "${bill.sponsors[0].fullName}"`);
    lines.push(`sponsor_party: "${bill.sponsors[0].party}"`);
    lines.push(`sponsor_state: "${bill.sponsors[0].state}"`);
  }

  if (bill.policyArea) {
    lines.push(`policy_area: "${bill.policyArea.name}"`);
  }

  if (bill.laws?.length) {
    lines.push(`law_type: "${bill.laws[0].type}"`);
    lines.push(`law_number: "${bill.laws[0].number}"`);
  }

  lines.push(`latest_action_date: "${bill.latestAction.actionDate}"`);
  lines.push(`latest_action: "${bill.latestAction.text.replace(/"/g, '\\"')}"`);
  lines.push(`update_date: "${bill.updateDate}"`);
  lines.push("---");
  lines.push("");

  // Title
  const typeLabel = BILL_TYPE_LABELS[bill.type] || bill.type;
  lines.push(`# ${bill.type} ${bill.number} - ${bill.title}`);
  lines.push("");
  lines.push(`**${typeLabel}** | **${bill.congress}th Congress**`);
  lines.push("");

  // Sponsor info
  if (bill.sponsors?.length) {
    lines.push("## Sponsor");
    lines.push("");
    for (const sponsor of bill.sponsors) {
      lines.push(`- **${sponsor.fullName}** (${sponsor.party}-${sponsor.state})`);
    }
    lines.push("");
  }

  // Cosponsors count
  if (bill.cosponsors && bill.cosponsors.count > 0) {
    lines.push(`**Cosponsors:** ${bill.cosponsors.count}`);
    lines.push("");
  }

  // Policy area
  if (bill.policyArea) {
    lines.push(`**Policy Area:** ${bill.policyArea.name}`);
    lines.push("");
  }

  // Law info
  if (bill.laws?.length) {
    lines.push("## Law");
    lines.push("");
    for (const law of bill.laws) {
      lines.push(`- ${law.type} ${law.number}`);
    }
    lines.push("");
  }

  // Latest Action
  lines.push("## Latest Action");
  lines.push("");
  lines.push(`${bill.latestAction.actionDate}: ${bill.latestAction.text}`);
  lines.push("");

  // Summaries
  if (summaries.length > 0) {
    lines.push("## Summaries");
    lines.push("");
    for (const summary of summaries) {
      lines.push(`### ${summary.actionDesc} (${summary.actionDate})`);
      lines.push("");
      // Strip HTML tags from summary text
      const cleanText = summary.text
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .trim();
      lines.push(cleanText);
      lines.push("");
    }
  }

  // Actions timeline
  if (actions.length > 0) {
    lines.push("## Actions");
    lines.push("");
    lines.push("| Date | Action | Chamber |");
    lines.push("|------|--------|---------|");
    for (const action of actions) {
      const chamber = action.sourceSystem.name;
      const text = action.text.replace(/\|/g, "\\|");
      lines.push(`| ${action.actionDate} | ${text} | ${chamber} |`);
    }
    lines.push("");
  }

  // Bill text
  if (billText) {
    lines.push("## Full Text");
    lines.push("");
    lines.push(billText);
    lines.push("");
  }

  // CBO Cost Estimates
  if (bill.cboCostEstimates?.length) {
    lines.push("## CBO Cost Estimates");
    lines.push("");
    for (const estimate of bill.cboCostEstimates) {
      lines.push(`- **${estimate.title}** (${estimate.pubDate.split("T")[0]})`);
      lines.push(`  ${estimate.description}`);
      lines.push(`  [View estimate](${estimate.url})`);
      lines.push("");
    }
  }

  // Metadata footer
  lines.push("---");
  lines.push("");
  lines.push(`*Last updated: ${bill.updateDateIncludingText || bill.updateDate}*`);
  lines.push(`*Source: [Congress.gov](https://www.congress.gov/bill/${bill.congress}th-congress/${bill.originChamber.toLowerCase()}-bill/${bill.number})*`);
  lines.push("");

  return lines.join("\n");
}

/**
 * Save a bill as a markdown file.
 */
export async function saveBillMarkdown(
  bill: BillDetail,
  summaries: BillSummary[] = [],
  actions: BillAction[] = [],
  billText: string | null = null
): Promise<string> {
  const dir = await ensureBillsDir(congressDir(bill.congress));
  const filename = billFilename(bill.congress, bill.type, bill.number);
  const filepath = join(dir, filename);
  const markdown = formatBillMarkdown(bill, summaries, actions, billText);

  await writeFile(filepath, markdown, "utf-8");
  return filepath;
}

/**
 * List all saved bill markdown files.
 */
export async function listSavedBills(): Promise<
  { congress: string; files: string[] }[]
> {
  try {
    const billsDir = getBillsDir();
    const entries = await readdir(billsDir, { withFileTypes: true });
    const result: { congress: string; files: string[] }[] = [];

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const subdir = join(billsDir, entry.name);
        const files = await readdir(subdir);
        const mdFiles = files.filter((f) => f.endsWith(".md"));
        if (mdFiles.length > 0) {
          result.push({ congress: entry.name, files: mdFiles });
        }
      }
    }

    return result;
  } catch {
    return [];
  }
}

/**
 * Read a saved bill markdown file.
 */
export async function readSavedBill(
  congress: number,
  type: BillType,
  number: string | number
): Promise<string | null> {
  const dir = join(getBillsDir(), congressDir(congress));
  const filename = billFilename(congress, type, number);
  const filepath = join(dir, filename);

  try {
    return await readFile(filepath, "utf-8");
  } catch {
    return null;
  }
}
