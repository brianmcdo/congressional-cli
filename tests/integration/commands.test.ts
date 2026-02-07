import { describe, test, expect, beforeEach, afterEach, spyOn } from "bun:test";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import {
  cmdListBills,
  cmdFetchBill,
  cmdBillText,
  cmdSync,
  cmdSaved,
} from "../../src/commands";
import {
  makeBillListItem,
  makeBillDetail,
  makeBillSummary,
  makeBillAction,
  makeTextVersion,
  makeListResponse,
  makeBillResponse,
  makeSummariesResponse,
  makeActionsResponse,
  makeTextVersionsResponse,
  SAMPLE_BILL_HTML,
} from "../fixtures";

// ─── Helpers ────────────────────────────────────────────────────────

let fetchMock: ReturnType<typeof spyOn>;
let consoleLogSpy: ReturnType<typeof spyOn>;
let consoleErrorSpy: ReturnType<typeof spyOn>;
let stdoutWriteSpy: ReturnType<typeof spyOn>;
let logOutput: string[];
let errorOutput: string[];

/**
 * Mock fetch to respond differently based on URL path.
 * This lets us set up a single mock that routes to different responses.
 */
function mockFetchRoutes(routes: Record<string, unknown>) {
  fetchMock = spyOn(globalThis, "fetch").mockImplementation(async (input: any) => {
    const url = typeof input === "string" ? input : input.url;

    for (const [pattern, body] of Object.entries(routes)) {
      if (url.includes(pattern)) {
        if (typeof body === "string") {
          return new Response(body, { status: 200, headers: { "Content-Type": "text/html" } });
        }
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    return new Response("Not Found", { status: 404 });
  });
}

beforeEach(() => {
  process.env.CONGRESSIONAL_API_KEY = "test-api-key";
  logOutput = [];
  errorOutput = [];
  consoleLogSpy = spyOn(console, "log").mockImplementation((...args: any[]) => {
    logOutput.push(args.map(String).join(" "));
  });
  consoleErrorSpy = spyOn(console, "error").mockImplementation((...args: any[]) => {
    errorOutput.push(args.map(String).join(" "));
  });
  stdoutWriteSpy = spyOn(process.stdout, "write").mockImplementation(() => true);
});

afterEach(async () => {
  if (fetchMock) fetchMock.mockRestore();
  consoleLogSpy.mockRestore();
  consoleErrorSpy.mockRestore();
  stdoutWriteSpy.mockRestore();

  // Clean up test files
  try {
    await rm(join(process.cwd(), "bills", "118th-congress", "118-HR-7777.md"));
  } catch {}
  try {
    await rm(join(process.cwd(), "bills", "118th-congress", "118-HR-6666.md"));
  } catch {}
  try {
    await rm(join(process.cwd(), "bills", "118th-congress", "118-S-5555.md"));
  } catch {}
});

// ─── cmdListBills ───────────────────────────────────────────────────

describe("cmdListBills", () => {
  test("displays bills from the API", async () => {
    const bills = [
      makeBillListItem({ number: "100", title: "First Bill" }),
      makeBillListItem({ number: "200", title: "Second Bill" }),
    ];
    mockFetchRoutes({ "/bill": makeListResponse(bills, 500) });

    await cmdListBills({});

    const output = logOutput.join("\n");
    expect(output).toContain("Fetching bills...");
    expect(output).toContain("Found 500 bills (showing 2):");
    expect(output).toContain("HR 100");
    expect(output).toContain("First Bill");
    expect(output).toContain("HR 200");
    expect(output).toContain("Second Bill");
  });

  test("displays message when no bills found", async () => {
    mockFetchRoutes({ "/bill": makeListResponse([]) });

    await cmdListBills({});

    const output = logOutput.join("\n");
    expect(output).toContain("No bills found matching your criteria.");
  });

  test("passes congress and type options to API", async () => {
    mockFetchRoutes({ "/bill/118/hr": makeListResponse([]) });

    await cmdListBills({ congress: "118", type: "hr" });

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/bill/118/hr");
  });

  test("displays latest action and update date", async () => {
    const bills = [
      makeBillListItem({
        latestAction: { actionDate: "2024-05-01", text: "Passed the House." },
        updateDate: "2024-05-02",
      }),
    ];
    mockFetchRoutes({ "/bill": makeListResponse(bills) });

    await cmdListBills({});

    const output = logOutput.join("\n");
    expect(output).toContain("Latest: 2024-05-01 - Passed the House.");
    expect(output).toContain("Updated: 2024-05-02");
  });
});

// ─── cmdFetchBill ───────────────────────────────────────────────────

describe("cmdFetchBill", () => {
  test("fetches a bill with all details and saves to markdown", async () => {
    const bill = makeBillDetail({ number: "7777", title: "Integration Test Act" });
    const summaries = [makeBillSummary()];
    const actions = [makeBillAction()];
    const textVersions = [makeTextVersion()];

    mockFetchRoutes({
      "/bill/118/hr/7777/summaries": makeSummariesResponse(summaries),
      "/bill/118/hr/7777/actions": makeActionsResponse(actions),
      "/bill/118/hr/7777/text": makeTextVersionsResponse(textVersions),
      "/bill/118/hr/7777": makeBillResponse(bill),
      "congress.gov/118/bills": SAMPLE_BILL_HTML,
    });

    await cmdFetchBill("118", "HR", "7777", {});

    const output = logOutput.join("\n");
    expect(output).toContain("Fetching HR 7777 from the 118th Congress...");
    expect(output).toContain("Title: Integration Test Act");
    expect(output).toContain("Sponsor: Rep. Smith, John [D-CA-12]");
    expect(output).toContain("Fetching summaries...");
    expect(output).toContain("Found 1 summary(ies).");
    expect(output).toContain("Fetching actions...");
    expect(output).toContain("Found 1 action(s).");
    expect(output).toContain("Fetching bill text...");
    expect(output).toContain("Saving to markdown...");
    expect(output).toContain("118-HR-7777.md");
  });

  test("handles bill with no sponsor", async () => {
    const bill = makeBillDetail({ number: "7777", sponsors: undefined });
    mockFetchRoutes({
      "/bill/118/hr/7777/summaries": makeSummariesResponse([]),
      "/bill/118/hr/7777/actions": makeActionsResponse([]),
      "/bill/118/hr/7777/text": makeTextVersionsResponse([]),
      "/bill/118/hr/7777": makeBillResponse(bill),
    });

    await cmdFetchBill("118", "HR", "7777", {});

    const output = logOutput.join("\n");
    expect(output).toContain("Sponsor: N/A");
  });

  test("handles bill with no text versions", async () => {
    const bill = makeBillDetail({ number: "7777" });
    mockFetchRoutes({
      "/bill/118/hr/7777/summaries": makeSummariesResponse([]),
      "/bill/118/hr/7777/actions": makeActionsResponse([]),
      "/bill/118/hr/7777/text": makeTextVersionsResponse([]),
      "/bill/118/hr/7777": makeBillResponse(bill),
    });

    await cmdFetchBill("118", "HR", "7777", {});

    const output = logOutput.join("\n");
    expect(output).toContain("No text versions available.");
  });
});

// ─── cmdBillText ────────────────────────────────────────────────────

describe("cmdBillText", () => {
  test("lists text versions for a bill", async () => {
    const textVersions = [
      makeTextVersion({ type: "Engrossed in House", date: "2024-03-15" }),
      makeTextVersion({ type: "Introduced in House", date: "2024-01-15" }),
    ];
    mockFetchRoutes({
      "/bill/118/hr/1234/text": makeTextVersionsResponse(textVersions),
      "congress.gov/118/bills": SAMPLE_BILL_HTML,
    });

    await cmdBillText("118", "HR", "1234", {});

    const output = logOutput.join("\n");
    expect(output).toContain("Found 2 text version(s):");
    expect(output).toContain("[1] Engrossed in House");
    expect(output).toContain("[2] Introduced in House");
    expect(output).toContain("Date: 2024-03-15");
  });

  test("displays message when no text versions", async () => {
    mockFetchRoutes({
      "/bill/118/hr/1234/text": makeTextVersionsResponse([]),
    });

    await cmdBillText("118", "HR", "1234", {});

    const output = logOutput.join("\n");
    expect(output).toContain("No text versions available for this bill.");
  });

  test("fetches specific version by number", async () => {
    const textVersions = [
      makeTextVersion({ type: "Engrossed in House" }),
      makeTextVersion({ type: "Introduced in House" }),
    ];
    mockFetchRoutes({
      "/bill/118/hr/1234/text": makeTextVersionsResponse(textVersions),
      "congress.gov/118/bills": "<p>Some bill text content</p>",
    });

    await cmdBillText("118", "HR", "1234", { version: "2" });

    const output = logOutput.join("\n");
    expect(output).toContain("Fetching text for version: Introduced in House...");
  });
});

// ─── cmdSync ────────────────────────────────────────────────────────

describe("cmdSync", () => {
  test("syncs multiple bills", async () => {
    const bills = [
      makeBillListItem({ number: "6666", congress: 118 }),
      makeBillListItem({ number: "5555", congress: 118, type: "S" }),
    ];
    mockFetchRoutes({
      "/bill?": makeListResponse(bills, 2),
      "/bill/118/hr/6666/summaries": makeSummariesResponse([]),
      "/bill/118/hr/6666/actions": makeActionsResponse([]),
      "/bill/118/hr/6666": makeBillResponse(makeBillDetail({ number: "6666" })),
      "/bill/118/s/5555/summaries": makeSummariesResponse([]),
      "/bill/118/s/5555/actions": makeActionsResponse([]),
      "/bill/118/s/5555": makeBillResponse(makeBillDetail({ number: "5555", type: "S" })),
    });

    await cmdSync({ limit: "2" });

    const output = logOutput.join("\n");
    expect(output).toContain("Syncing bills...");
    expect(output).toContain("Found 2 bills. Syncing 2...");
    expect(output).toContain("Sync complete: 2 saved, 0 errors.");
  });

  test("handles errors during sync gracefully", async () => {
    const bills = [makeBillListItem({ number: "6666" })];
    mockFetchRoutes({
      "/bill?": makeListResponse(bills, 1),
    });
    // The second fetch (for bill detail) will 404 because no route matches

    await cmdSync({ limit: "1" });

    const output = logOutput.join("\n");
    expect(output).toContain("Sync complete: 0 saved, 1 errors.");
  });

  test("displays message when no bills to sync", async () => {
    mockFetchRoutes({ "/bill": makeListResponse([]) });

    await cmdSync({});

    const output = logOutput.join("\n");
    expect(output).toContain("No bills found matching your criteria.");
  });
});

// ─── cmdSaved ───────────────────────────────────────────────────────

describe("cmdSaved", () => {
  test("lists saved bill files", async () => {
    // Save a bill first so there's something to list
    const { saveBillMarkdown } = await import("../../src/storage");
    await saveBillMarkdown(makeBillDetail({ number: "7777" }));

    await cmdSaved();

    const output = logOutput.join("\n");
    expect(output).toContain("Saved bills:");
    expect(output).toContain("118th-congress/");
    expect(output).toContain("118-HR-7777.md");
  });
});
