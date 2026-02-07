import { describe, test, expect, beforeEach, afterEach, mock, spyOn } from "bun:test";
import {
  listBills,
  getBill,
  getBillSummaries,
  getBillTextVersions,
  getBillActions,
  fetchBillText,
} from "../../src/api";
import { clearRuntimeOverrides } from "../../src/config";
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

// ─── Fetch Mock Helpers ─────────────────────────────────────────────

let fetchMock: ReturnType<typeof spyOn>;

function mockFetchResponse(body: unknown, status = 200) {
  fetchMock = spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    })
  );
}

function mockFetchTextResponse(text: string, status = 200) {
  fetchMock = spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(text, {
      status,
      headers: { "Content-Type": "text/html" },
    })
  );
}

function mockFetchFailure(status: number, body = "Error") {
  fetchMock = spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(body, { status })
  );
}

function mockFetchNetworkError() {
  fetchMock = spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network error"));
}

beforeEach(() => {
  process.env.CONGRESSIONAL_API_KEY = "test-api-key-12345";
  clearRuntimeOverrides();
});

afterEach(() => {
  if (fetchMock) fetchMock.mockRestore();
});

// ─── listBills ──────────────────────────────────────────────────────

describe("listBills", () => {
  test("fetches bills with default options", async () => {
    const bills = [makeBillListItem(), makeBillListItem({ number: "5678" })];
    mockFetchResponse(makeListResponse(bills, 100));

    const result = await listBills();

    expect(result.bills).toHaveLength(2);
    expect(result.pagination.count).toBe(100);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill?");
    expect(calledUrl).toContain("api_key=test-api-key-12345");
    expect(calledUrl).toContain("format=json");
  });

  test("appends congress to path when provided", async () => {
    mockFetchResponse(makeListResponse([]));

    await listBills({ congress: 118 });

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill/118?");
  });

  test("appends congress and type to path when both provided", async () => {
    mockFetchResponse(makeListResponse([]));

    await listBills({ congress: 118, type: "HR" });

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill/118/hr?");
  });

  test("does not append type without congress", async () => {
    mockFetchResponse(makeListResponse([]));

    await listBills({ type: "HR" });

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill?");
    expect(calledUrl).not.toContain("/hr");
  });

  test("passes limit and offset as query params", async () => {
    mockFetchResponse(makeListResponse([]));

    await listBills({ limit: 50, offset: 10 });

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("limit=50");
    expect(calledUrl).toContain("offset=10");
  });

  test("passes date range params", async () => {
    mockFetchResponse(makeListResponse([]));

    await listBills({
      fromDateTime: "2024-01-01T00:00:00Z",
      toDateTime: "2024-06-30T00:00:00Z",
    });

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("fromDateTime=2024-01-01T00%3A00%3A00Z");
    expect(calledUrl).toContain("toDateTime=2024-06-30T00%3A00%3A00Z");
  });

  test("passes sort param", async () => {
    mockFetchResponse(makeListResponse([]));

    await listBills({ sort: "updateDate+asc" });

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("sort=updateDate%2Basc");
  });

  test("returns empty bills array when API returns no bills", async () => {
    mockFetchResponse({ request: { contentType: "json", format: "json" } });

    const result = await listBills();

    expect(result.bills).toEqual([]);
    expect(result.pagination.count).toBe(0);
  });

  test("throws on API error", async () => {
    mockFetchFailure(403, "Forbidden");

    expect(listBills()).rejects.toThrow("API request failed (403)");
  });

  test("throws when API key is missing from all sources", async () => {
    delete process.env.CONGRESSIONAL_API_KEY;
    clearRuntimeOverrides();

    expect(listBills()).rejects.toThrow("API key not found");
  });
});

// ─── getBill ────────────────────────────────────────────────────────

describe("getBill", () => {
  test("fetches a specific bill by congress, type, and number", async () => {
    const bill = makeBillDetail();
    mockFetchResponse(makeBillResponse(bill));

    const result = await getBill(118, "HR", 1234);

    expect(result.title).toBe("Test Act of 2024");
    expect(result.congress).toBe(118);
    expect(result.type).toBe("HR");

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill/118/hr/1234?");
  });

  test("uses lowercase type in URL path", async () => {
    mockFetchResponse(makeBillResponse(makeBillDetail({ type: "SJRES" })));

    await getBill(117, "SJRES", 50);

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill/117/sjres/50?");
  });

  test("throws when bill is not found in response", async () => {
    mockFetchResponse({ request: { contentType: "json", format: "json" } });

    expect(getBill(118, "HR", 999999)).rejects.toThrow("Bill not found");
  });

  test("throws on HTTP error", async () => {
    mockFetchFailure(404, "Not Found");

    expect(getBill(118, "HR", 999999)).rejects.toThrow("API request failed (404)");
  });
});

// ─── getBillSummaries ───────────────────────────────────────────────

describe("getBillSummaries", () => {
  test("fetches summaries for a bill", async () => {
    const summaries = [
      makeBillSummary({ actionDesc: "Introduced in House" }),
      makeBillSummary({ actionDesc: "Passed House", actionDate: "2024-03-01" }),
    ];
    mockFetchResponse(makeSummariesResponse(summaries));

    const result = await getBillSummaries(118, "HR", 1234);

    expect(result).toHaveLength(2);
    expect(result[0].actionDesc).toBe("Introduced in House");
    expect(result[1].actionDesc).toBe("Passed House");

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill/118/hr/1234/summaries?");
  });

  test("returns empty array when no summaries", async () => {
    mockFetchResponse({ request: { contentType: "json", format: "json" } });

    const result = await getBillSummaries(118, "HR", 1234);

    expect(result).toEqual([]);
  });
});

// ─── getBillTextVersions ────────────────────────────────────────────

describe("getBillTextVersions", () => {
  test("fetches text versions for a bill", async () => {
    const textVersions = [
      makeTextVersion({ type: "Engrossed in House" }),
      makeTextVersion({ type: "Introduced in House" }),
    ];
    mockFetchResponse(makeTextVersionsResponse(textVersions));

    const result = await getBillTextVersions(118, "HR", 1234);

    expect(result).toHaveLength(2);
    expect(result[0].type).toBe("Engrossed in House");

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill/118/hr/1234/text?");
  });

  test("returns empty array when no text versions", async () => {
    mockFetchResponse({ request: { contentType: "json", format: "json" } });

    const result = await getBillTextVersions(118, "HR", 1234);

    expect(result).toEqual([]);
  });
});

// ─── getBillActions ─────────────────────────────────────────────────

describe("getBillActions", () => {
  test("fetches actions for a bill", async () => {
    const actions = [
      makeBillAction({ text: "Introduced in House" }),
      makeBillAction({ text: "Referred to Committee", actionDate: "2024-01-16" }),
    ];
    mockFetchResponse(makeActionsResponse(actions));

    const result = await getBillActions(118, "HR", 1234);

    expect(result).toHaveLength(2);
    expect(result[0].text).toBe("Introduced in House");

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/v3/bill/118/hr/1234/actions?");
  });

  test("returns empty array when no actions", async () => {
    mockFetchResponse({ request: { contentType: "json", format: "json" } });

    const result = await getBillActions(118, "HR", 1234);

    expect(result).toEqual([]);
  });
});

// ─── fetchBillText ──────────────────────────────────────────────────

describe("fetchBillText", () => {
  test("fetches and converts HTML bill text to plain text", async () => {
    const tv = makeTextVersion();
    mockFetchTextResponse(SAMPLE_BILL_HTML);

    const result = await fetchBillText(tv);

    expect(result).not.toBeNull();
    expect(result).toContain("Test Act of 2024");
    expect(result).toContain("SECTION 1. SHORT TITLE.");
    expect(result).toContain("SECTION 2. FINDINGS.");
    // HTML tags should be stripped
    expect(result).not.toContain("<p>");
    expect(result).not.toContain("<h1>");
    expect(result).not.toContain("<style>");
  });

  test("decodes HTML entities", async () => {
    mockFetchTextResponse(SAMPLE_BILL_HTML);

    const result = await fetchBillText(makeTextVersion());

    expect(result).toContain('"Test Act of 2024"');
    expect(result).toContain("tested & verified");
  });

  test("converts HTML headings to markdown headings", async () => {
    mockFetchTextResponse("<h1>Title</h1><h2>Section 1</h2><h3>Subsection</h3>");

    const result = await fetchBillText(makeTextVersion());

    expect(result).toContain("# Title");
    expect(result).toContain("## Section 1");
    expect(result).toContain("### Subsection");
  });

  test("converts list items to markdown bullets", async () => {
    mockFetchTextResponse("<ul><li>Item one</li><li>Item two</li></ul>");

    const result = await fetchBillText(makeTextVersion());

    expect(result).toContain("- Item one");
    expect(result).toContain("- Item two");
  });

  test("wraps pre blocks in code fences", async () => {
    mockFetchTextResponse("<pre>function test() {}</pre>");

    const result = await fetchBillText(makeTextVersion());

    expect(result).toContain("```\nfunction test() {}\n```");
  });

  test("strips style and script tags", async () => {
    mockFetchTextResponse(
      "<style>body{color:red}</style><script>alert('x')</script><p>Content</p>"
    );

    const result = await fetchBillText(makeTextVersion());

    expect(result).not.toContain("color:red");
    expect(result).not.toContain("alert");
    expect(result).toContain("Content");
  });

  test("collapses multiple newlines", async () => {
    mockFetchTextResponse("<p>Para 1</p><p></p><p></p><p></p><p>Para 2</p>");

    const result = await fetchBillText(makeTextVersion());

    expect(result).not.toContain("\n\n\n");
  });

  test("prefers Formatted Text format", async () => {
    const tv = makeTextVersion({
      formats: [
        { type: "text/plain", url: "https://example.com/plain.txt" },
        { type: "Formatted Text", url: "https://example.com/formatted.htm" },
        { type: "PDF", url: "https://example.com/doc.pdf" },
      ],
    });
    mockFetchTextResponse("<p>Formatted content</p>");

    await fetchBillText(tv);

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toBe("https://example.com/formatted.htm");
  });

  test("falls back to text/plain format", async () => {
    const tv = makeTextVersion({
      formats: [
        { type: "text/plain", url: "https://example.com/plain.txt" },
        { type: "PDF", url: "https://example.com/doc.pdf" },
      ],
    });
    mockFetchTextResponse("Plain text content");

    await fetchBillText(tv);

    const calledUrl = (fetchMock!.mock.calls[0] as [string])[0];
    expect(calledUrl).toBe("https://example.com/plain.txt");
  });

  test("returns null when no compatible format available", async () => {
    const tv = makeTextVersion({
      formats: [{ type: "PDF", url: "https://example.com/doc.pdf" }],
    });

    const result = await fetchBillText(tv);

    expect(result).toBeNull();
  });

  test("returns null when no formats available", async () => {
    const tv = makeTextVersion({ formats: [] });

    const result = await fetchBillText(tv);

    expect(result).toBeNull();
  });

  test("returns null on fetch error", async () => {
    mockFetchNetworkError();

    const result = await fetchBillText(makeTextVersion());

    expect(result).toBeNull();
  });

  test("returns null on non-OK response", async () => {
    mockFetchFailure(500);

    const result = await fetchBillText(makeTextVersion());

    expect(result).toBeNull();
  });
});
