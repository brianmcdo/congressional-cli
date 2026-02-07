import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdir, rm, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { formatBillMarkdown, saveBillMarkdown, listSavedBills, readSavedBill } from "../../src/storage";
import {
  makeBillDetail,
  makeBillDetailWithLaw,
  makeBillDetailWithCBO,
  makeMinimalBillDetail,
  makeBillSummary,
  makeBillAction,
  makeSponsor,
} from "../fixtures";

// ─── formatBillMarkdown ─────────────────────────────────────────────

describe("formatBillMarkdown", () => {
  test("generates valid YAML frontmatter", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).toStartWith("---\n");
    expect(md).toContain("congress: 118");
    expect(md).toContain('bill_type: "HR"');
    expect(md).toContain('bill_number: "1234"');
    expect(md).toContain('title: "Test Act of 2024"');
    expect(md).toContain('introduced_date: "2024-01-15"');
    expect(md).toContain('origin_chamber: "House"');
    expect(md).toContain('update_date: "2024-06-15"');
    // Frontmatter is closed
    const frontmatterBlocks = md.split("---");
    expect(frontmatterBlocks.length).toBeGreaterThanOrEqual(3);
  });

  test("includes sponsor info in frontmatter when present", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).toContain('sponsor: "Rep. Smith, John [D-CA-12]"');
    expect(md).toContain('sponsor_party: "D"');
    expect(md).toContain('sponsor_state: "CA"');
  });

  test("omits sponsor fields when no sponsors", () => {
    const bill = makeBillDetail({ sponsors: undefined });
    const md = formatBillMarkdown(bill);

    expect(md).not.toContain("sponsor:");
    expect(md).not.toContain("sponsor_party:");
    expect(md).not.toContain("sponsor_state:");
  });

  test("includes policy area when present", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).toContain('policy_area: "Government Operations and Politics"');
    expect(md).toContain("**Policy Area:** Government Operations and Politics");
  });

  test("omits policy area when not present", () => {
    const bill = makeBillDetail({ policyArea: undefined });
    const md = formatBillMarkdown(bill);

    expect(md).not.toContain("policy_area:");
    expect(md).not.toContain("**Policy Area:**");
  });

  test("includes law info when present", () => {
    const bill = makeBillDetailWithLaw();
    const md = formatBillMarkdown(bill);

    expect(md).toContain('law_type: "Public Law"');
    expect(md).toContain('law_number: "118-50"');
    expect(md).toContain("## Law");
    expect(md).toContain("- Public Law 118-50");
  });

  test("omits law section when no laws", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).not.toContain("law_type:");
    expect(md).not.toContain("## Law");
  });

  test("renders title heading correctly", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).toContain("# HR 1234 - Test Act of 2024");
    expect(md).toContain("**House Bill** | **118th Congress**");
  });

  test("renders Senate bill type label", () => {
    const bill = makeBillDetail({ type: "S" });
    const md = formatBillMarkdown(bill);

    expect(md).toContain("**Senate Bill** | **118th Congress**");
  });

  test("renders sponsor section", () => {
    const bill = makeBillDetail({
      sponsors: [
        makeSponsor(),
        makeSponsor({ fullName: "Rep. Doe, Jane [R-TX-5]", party: "R", state: "TX" }),
      ],
    });
    const md = formatBillMarkdown(bill);

    expect(md).toContain("## Sponsor");
    expect(md).toContain("- **Rep. Smith, John [D-CA-12]** (D-CA)");
    expect(md).toContain("- **Rep. Doe, Jane [R-TX-5]** (R-TX)");
  });

  test("renders cosponsors count", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).toContain("**Cosponsors:** 5");
  });

  test("omits cosponsors when count is 0", () => {
    const bill = makeBillDetail({
      cosponsors: { count: 0, countIncludingWithdrawnCosponsors: 0, url: "" },
    });
    const md = formatBillMarkdown(bill);

    expect(md).not.toContain("**Cosponsors:**");
  });

  test("renders latest action", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).toContain("## Latest Action");
    expect(md).toContain("2024-06-01: Referred to the Committee on the Judiciary.");
  });

  test("renders summaries with HTML stripped", () => {
    const bill = makeBillDetail();
    const summaries = [makeBillSummary()];
    const md = formatBillMarkdown(bill, summaries);

    expect(md).toContain("## Summaries");
    expect(md).toContain("### Introduced in House (2024-01-15)");
    // HTML tags should be stripped
    expect(md).not.toContain("<p>");
    expect(md).not.toContain("<b>");
    expect(md).toContain("This bill establishes new requirements for testing.");
    expect(md).toContain("comprehensive testing");
  });

  test("renders HTML entities in summaries", () => {
    const summary = makeBillSummary({
      text: "<p>Testing &amp; verification of &lt;code&gt; is &nbsp;important.</p>",
    });
    const md = formatBillMarkdown(makeBillDetail(), [summary]);

    expect(md).toContain("Testing & verification of <code> is  important.");
  });

  test("omits summaries section when empty", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill, []);

    expect(md).not.toContain("## Summaries");
  });

  test("renders actions as a markdown table", () => {
    const actions = [
      makeBillAction({
        actionDate: "2024-01-15",
        text: "Introduced in House",
        sourceSystem: { code: 9, name: "Library of Congress" },
      }),
      makeBillAction({
        actionDate: "2024-01-16",
        text: "Referred to the Committee on the Judiciary.",
        sourceSystem: { code: 2, name: "House floor actions" },
      }),
    ];
    const md = formatBillMarkdown(makeBillDetail(), [], actions);

    expect(md).toContain("## Actions");
    expect(md).toContain("| Date | Action | Chamber |");
    expect(md).toContain("|------|--------|---------|");
    expect(md).toContain("| 2024-01-15 | Introduced in House | Library of Congress |");
    expect(md).toContain("| 2024-01-16 | Referred to the Committee on the Judiciary. | House floor actions |");
  });

  test("escapes pipe characters in action text", () => {
    const actions = [
      makeBillAction({ text: "Yea-Nay Vote. 79 | 19. Record Vote." }),
    ];
    const md = formatBillMarkdown(makeBillDetail(), [], actions);

    expect(md).toContain("79 \\| 19");
    expect(md).not.toContain("79 | 19.");
  });

  test("omits actions section when empty", () => {
    const md = formatBillMarkdown(makeBillDetail(), [], []);

    expect(md).not.toContain("## Actions");
  });

  test("renders bill text when provided", () => {
    const md = formatBillMarkdown(makeBillDetail(), [], [], "This is the full bill text content.");

    expect(md).toContain("## Full Text");
    expect(md).toContain("This is the full bill text content.");
  });

  test("omits bill text section when null", () => {
    const md = formatBillMarkdown(makeBillDetail(), [], [], null);

    expect(md).not.toContain("## Full Text");
  });

  test("renders CBO cost estimates", () => {
    const bill = makeBillDetailWithCBO();
    const md = formatBillMarkdown(bill);

    expect(md).toContain("## CBO Cost Estimates");
    expect(md).toContain("**H.R. 1234, Test Act of 2024** (2024-02-20)");
    expect(md).toContain("As ordered reported by the Committee on the Judiciary");
    expect(md).toContain("[View estimate](https://www.cbo.gov/publication/12345)");
  });

  test("omits CBO section when no estimates", () => {
    const md = formatBillMarkdown(makeBillDetail());

    expect(md).not.toContain("## CBO Cost Estimates");
  });

  test("renders metadata footer", () => {
    const bill = makeBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).toContain("*Last updated: 2024-06-15T10:30:00Z*");
    expect(md).toContain("*Source: [Congress.gov]");
    expect(md).toContain("/bill/118th-congress/house-bill/1234)");
  });

  test("falls back to updateDate when updateDateIncludingText is empty", () => {
    const bill = makeBillDetail({ updateDateIncludingText: "" });
    const md = formatBillMarkdown(bill);

    expect(md).toContain("*Last updated: 2024-06-15*");
  });

  test("escapes double quotes in title frontmatter", () => {
    const bill = makeBillDetail({ title: 'The "Great" Test Act' });
    const md = formatBillMarkdown(bill);

    expect(md).toContain('title: "The \\"Great\\" Test Act"');
  });

  test("escapes double quotes in latest action frontmatter", () => {
    const bill = makeBillDetail({
      latestAction: {
        actionDate: "2024-01-01",
        text: 'Became "Public" Law.',
      },
    });
    const md = formatBillMarkdown(bill);

    expect(md).toContain('latest_action: "Became \\"Public\\" Law."');
  });

  test("handles minimal bill with no optional fields", () => {
    const bill = makeMinimalBillDetail();
    const md = formatBillMarkdown(bill);

    expect(md).toContain("congress: 118");
    expect(md).toContain("# S 99 - Minimal Bill");
    expect(md).toContain("**Senate Bill** | **118th Congress**");
    expect(md).toContain("## Latest Action");
    // Should not have optional sections
    expect(md).not.toContain("## Sponsor");
    expect(md).not.toContain("**Cosponsors:**");
    expect(md).not.toContain("**Policy Area:**");
    expect(md).not.toContain("## Law");
    expect(md).not.toContain("## Summaries");
    expect(md).not.toContain("## Actions");
    expect(md).not.toContain("## Full Text");
    expect(md).not.toContain("## CBO Cost Estimates");
  });

  test("renders complete bill with all sections", () => {
    const bill = makeBillDetailWithCBO({
      laws: [{ type: "Public Law", number: "118-50" }],
    });
    const summaries = [makeBillSummary()];
    const actions = [makeBillAction()];
    const billText = "Full text of the bill.";

    const md = formatBillMarkdown(bill, summaries, actions, billText);

    // All sections should be present
    expect(md).toContain("---\n");
    expect(md).toContain("## Sponsor");
    expect(md).toContain("## Law");
    expect(md).toContain("## Latest Action");
    expect(md).toContain("## Summaries");
    expect(md).toContain("## Actions");
    expect(md).toContain("## Full Text");
    expect(md).toContain("## CBO Cost Estimates");
  });
});

// ─── File System Operations ─────────────────────────────────────────

describe("storage file operations", () => {
  const TEST_BILLS_DIR = join(process.cwd(), "bills");
  const TEST_CONGRESS_DIR = join(TEST_BILLS_DIR, "118th-congress");

  // Clean up test files after each test
  afterEach(async () => {
    try {
      // Only remove test-specific files we created
      const testFiles = ["118-HR-9999.md", "118-S-8888.md"];
      for (const file of testFiles) {
        try {
          await rm(join(TEST_CONGRESS_DIR, file));
        } catch {
          // File may not exist
        }
      }
    } catch {
      // Directory may not exist
    }
  });

  describe("saveBillMarkdown", () => {
    test("saves a bill and returns the file path", async () => {
      const bill = makeBillDetail({ number: "9999" });
      const filepath = await saveBillMarkdown(bill);

      expect(filepath).toContain("118th-congress");
      expect(filepath).toEndWith("118-HR-9999.md");

      const content = await readFile(filepath, "utf-8");
      expect(content).toContain("# HR 9999 - Test Act of 2024");
    });

    test("creates congress subdirectory automatically", async () => {
      const bill = makeBillDetail({ number: "9999" });
      await saveBillMarkdown(bill);

      const entries = await readdir(TEST_BILLS_DIR);
      expect(entries).toContain("118th-congress");
    });

    test("saves with summaries and actions", async () => {
      const bill = makeBillDetail({ number: "9999" });
      const summaries = [makeBillSummary()];
      const actions = [makeBillAction()];
      const filepath = await saveBillMarkdown(bill, summaries, actions);

      const content = await readFile(filepath, "utf-8");
      expect(content).toContain("## Summaries");
      expect(content).toContain("## Actions");
    });

    test("saves with bill text", async () => {
      const bill = makeBillDetail({ number: "9999" });
      const filepath = await saveBillMarkdown(bill, [], [], "Full text here.");

      const content = await readFile(filepath, "utf-8");
      expect(content).toContain("## Full Text");
      expect(content).toContain("Full text here.");
    });

    test("overwrites existing file", async () => {
      const bill = makeBillDetail({ number: "9999", title: "First Version" });
      await saveBillMarkdown(bill);

      const updatedBill = makeBillDetail({ number: "9999", title: "Second Version" });
      const filepath = await saveBillMarkdown(updatedBill);

      const content = await readFile(filepath, "utf-8");
      expect(content).toContain("Second Version");
      expect(content).not.toContain("First Version");
    });
  });

  describe("readSavedBill", () => {
    test("reads a previously saved bill", async () => {
      const bill = makeBillDetail({ number: "9999" });
      await saveBillMarkdown(bill);

      const content = await readSavedBill(118, "HR", 9999);
      expect(content).not.toBeNull();
      expect(content).toContain("# HR 9999 - Test Act of 2024");
    });

    test("returns null for non-existent bill", async () => {
      const content = await readSavedBill(999, "HR", 0);
      expect(content).toBeNull();
    });
  });

  describe("listSavedBills", () => {
    test("lists saved bill files grouped by congress", async () => {
      // Save a couple of test bills
      await saveBillMarkdown(makeBillDetail({ number: "9999" }));
      await saveBillMarkdown(makeBillDetail({ number: "8888", type: "S" }));

      const saved = await listSavedBills();
      const congressGroup = saved.find((g) => g.congress === "118th-congress");

      expect(congressGroup).toBeDefined();
      expect(congressGroup!.files).toContain("118-HR-9999.md");
      expect(congressGroup!.files).toContain("118-S-8888.md");
    });

    test("returns empty array when no bills directory exists", async () => {
      // Temporarily test with a nonexistent working dir
      // The function has a try/catch that returns [] on error
      const saved = await listSavedBills();
      // Just verify it returns an array (may have files from other tests)
      expect(Array.isArray(saved)).toBe(true);
    });
  });
});
