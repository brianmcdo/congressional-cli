/**
 * Test fixtures and factories for congressional-cli tests.
 */
import type {
  BillDetail,
  BillListItem,
  BillSummary,
  BillAction,
  TextVersion,
  BillSponsor,
  ApiResponse,
} from "../src/types";

// ── Bill Sponsor Factory ────────────────────────────────────────────

export function makeSponsor(overrides: Partial<BillSponsor> = {}): BillSponsor {
  return {
    bioguideId: "S000001",
    fullName: "Rep. Smith, John [D-CA-12]",
    firstName: "John",
    lastName: "Smith",
    party: "D",
    state: "CA",
    url: "https://api.congress.gov/v3/member/S000001",
    district: 12,
    isByRequest: "N",
    ...overrides,
  };
}

// ── Bill Detail Factory ─────────────────────────────────────────────

export function makeBillDetail(overrides: Partial<BillDetail> = {}): BillDetail {
  return {
    number: "1234",
    updateDate: "2024-06-15",
    updateDateIncludingText: "2024-06-15T10:30:00Z",
    originChamber: "House",
    type: "HR",
    introducedDate: "2024-01-15",
    congress: 118,
    title: "Test Act of 2024",
    sponsors: [makeSponsor()],
    cosponsors: {
      count: 5,
      countIncludingWithdrawnCosponsors: 6,
      url: "https://api.congress.gov/v3/bill/118/hr/1234/cosponsors",
    },
    policyArea: { name: "Government Operations and Politics" },
    latestAction: {
      actionDate: "2024-06-01",
      text: "Referred to the Committee on the Judiciary.",
    },
    ...overrides,
  };
}

// ── Bill with Law ───────────────────────────────────────────────────

export function makeBillDetailWithLaw(overrides: Partial<BillDetail> = {}): BillDetail {
  return makeBillDetail({
    laws: [{ type: "Public Law", number: "118-50" }],
    latestAction: {
      actionDate: "2024-03-15",
      text: "Became Public Law No: 118-50.",
    },
    ...overrides,
  });
}

// ── Bill with CBO Estimates ─────────────────────────────────────────

export function makeBillDetailWithCBO(overrides: Partial<BillDetail> = {}): BillDetail {
  return makeBillDetail({
    cboCostEstimates: [
      {
        pubDate: "2024-02-20T15:00:00Z",
        title: "H.R. 1234, Test Act of 2024",
        url: "https://www.cbo.gov/publication/12345",
        description: "As ordered reported by the Committee on the Judiciary on February 10, 2024",
      },
    ],
    ...overrides,
  });
}

// ── Minimal Bill (no optional fields) ───────────────────────────────

export function makeMinimalBillDetail(overrides: Partial<BillDetail> = {}): BillDetail {
  return {
    number: "99",
    updateDate: "2024-01-01",
    updateDateIncludingText: "2024-01-01T00:00:00Z",
    originChamber: "Senate",
    type: "S",
    introducedDate: "2024-01-01",
    congress: 118,
    title: "Minimal Bill",
    latestAction: {
      actionDate: "2024-01-01",
      text: "Introduced in Senate.",
    },
    ...overrides,
  };
}

// ── Bill List Item Factory ──────────────────────────────────────────

export function makeBillListItem(overrides: Partial<BillListItem> = {}): BillListItem {
  return {
    congress: 118,
    type: "HR",
    originChamber: "House",
    originChamberCode: "H",
    number: "1234",
    url: "https://api.congress.gov/v3/bill/118/hr/1234",
    title: "Test Act of 2024",
    updateDate: "2024-06-15",
    updateDateIncludingText: "2024-06-15T10:30:00Z",
    latestAction: {
      actionDate: "2024-06-01",
      text: "Referred to the Committee on the Judiciary.",
    },
    ...overrides,
  };
}

// ── Bill Summary Factory ────────────────────────────────────────────

export function makeBillSummary(overrides: Partial<BillSummary> = {}): BillSummary {
  return {
    actionDate: "2024-01-15",
    actionDesc: "Introduced in House",
    text: "<p>This bill establishes new requirements for testing.</p><p>Specifically, it requires <b>comprehensive testing</b> of all software.</p>",
    updateDate: "2024-02-01",
    versionCode: "00",
    ...overrides,
  };
}

// ── Bill Action Factory ─────────────────────────────────────────────

export function makeBillAction(overrides: Partial<BillAction> = {}): BillAction {
  return {
    actionDate: "2024-01-15",
    text: "Introduced in House",
    type: "IntroReferral",
    sourceSystem: {
      code: 9,
      name: "Library of Congress",
    },
    ...overrides,
  };
}

// ── Text Version Factory ────────────────────────────────────────────

export function makeTextVersion(overrides: Partial<TextVersion> = {}): TextVersion {
  return {
    date: "2024-01-15",
    type: "Introduced in House",
    url: "https://api.congress.gov/v3/bill/118/hr/1234/text/ih",
    formats: [
      { type: "Formatted Text", url: "https://www.congress.gov/118/bills/hr1234/BILLS-118hr1234ih.htm" },
      { type: "PDF", url: "https://www.congress.gov/118/bills/hr1234/BILLS-118hr1234ih.pdf" },
      { type: "XML", url: "https://www.congress.gov/118/bills/hr1234/BILLS-118hr1234ih.xml" },
    ],
    ...overrides,
  };
}

// ── API Response Wrappers ───────────────────────────────────────────

export function makeListResponse(
  bills: BillListItem[],
  count?: number
): ApiResponse<BillListItem> {
  return {
    pagination: { count: count ?? bills.length },
    request: { contentType: "application/json", format: "json" },
    bills,
  };
}

export function makeBillResponse(bill: BillDetail): ApiResponse<BillDetail> {
  return {
    request: { contentType: "application/json", format: "json" },
    bill,
  };
}

export function makeSummariesResponse(summaries: BillSummary[]): ApiResponse<BillDetail> {
  return {
    request: { contentType: "application/json", format: "json" },
    summaries,
  };
}

export function makeActionsResponse(actions: BillAction[]): ApiResponse<BillDetail> {
  return {
    request: { contentType: "application/json", format: "json" },
    actions,
  };
}

export function makeTextVersionsResponse(textVersions: TextVersion[]): ApiResponse<BillDetail> {
  return {
    request: { contentType: "application/json", format: "json" },
    textVersions,
  };
}

// ── HTML Bill Text Fixture ──────────────────────────────────────────

export const SAMPLE_BILL_HTML = `
<html>
<head><style>body { font-family: serif; }</style></head>
<body>
<h1>Test Act of 2024</h1>
<p>Be it enacted by the Senate and House of Representatives of the United States of America in Congress assembled,</p>
<h2>SECTION 1. SHORT TITLE.</h2>
<p>This Act may be cited as the &quot;Test Act of 2024&quot;.</p>
<h2>SECTION 2. FINDINGS.</h2>
<p>Congress finds the following:</p>
<ul>
<li>Testing is important.</li>
<li>Software should be tested &amp; verified.</li>
</ul>
<pre>Code example here</pre>
<p>End of bill.</p>
</body>
</html>
`;
