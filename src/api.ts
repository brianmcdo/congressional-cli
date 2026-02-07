import type {
  ApiResponse,
  BillListItem,
  BillDetail,
  BillSummary,
  TextVersion,
  BillAction,
  FetchBillsOptions,
  BillType,
} from "./types";
import { resolveApiKey } from "./config";

const BASE_URL = "https://api.congress.gov/v3";

async function apiFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const apiKey = resolveApiKey();
  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("format", "json");

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }

  const response = await fetch(url.toString());

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`API request failed (${response.status}): ${text}`);
  }

  return response.json() as Promise<T>;
}

/**
 * List bills with optional filtering by congress, type, and date range.
 */
export async function listBills(options: FetchBillsOptions = {}): Promise<{
  bills: BillListItem[];
  pagination: { count: number; next?: string };
}> {
  let path = "/bill";

  if (options.congress) {
    path += `/${options.congress}`;
    if (options.type) {
      path += `/${options.type.toLowerCase()}`;
    }
  }

  const params: Record<string, string> = {};

  if (options.limit) params.limit = String(options.limit);
  if (options.offset) params.offset = String(options.offset);
  if (options.fromDateTime) params.fromDateTime = options.fromDateTime;
  if (options.toDateTime) params.toDateTime = options.toDateTime;
  if (options.sort) params.sort = options.sort;

  const data = await apiFetch<ApiResponse<BillListItem>>(path, params);

  return {
    bills: data.bills ?? [],
    pagination: data.pagination ?? { count: 0 },
  };
}

/**
 * Fetch detailed information about a specific bill.
 */
export async function getBill(
  congress: number,
  type: BillType,
  number: number
): Promise<BillDetail> {
  const data = await apiFetch<ApiResponse<BillDetail>>(
    `/bill/${congress}/${type.toLowerCase()}/${number}`
  );

  if (!data.bill) {
    throw new Error(`Bill not found: ${type} ${number} (${congress}th Congress)`);
  }

  return data.bill;
}

/**
 * Fetch summaries for a specific bill.
 */
export async function getBillSummaries(
  congress: number,
  type: BillType,
  number: number
): Promise<BillSummary[]> {
  const data = await apiFetch<ApiResponse<BillDetail>>(
    `/bill/${congress}/${type.toLowerCase()}/${number}/summaries`
  );

  return data.summaries ?? [];
}

/**
 * Fetch text versions for a specific bill.
 */
export async function getBillTextVersions(
  congress: number,
  type: BillType,
  number: number
): Promise<TextVersion[]> {
  const data = await apiFetch<ApiResponse<BillDetail>>(
    `/bill/${congress}/${type.toLowerCase()}/${number}/text`
  );

  return data.textVersions ?? [];
}

/**
 * Fetch actions for a specific bill.
 */
export async function getBillActions(
  congress: number,
  type: BillType,
  number: number
): Promise<BillAction[]> {
  const data = await apiFetch<ApiResponse<BillDetail>>(
    `/bill/${congress}/${type.toLowerCase()}/${number}/actions`
  );

  return data.actions ?? [];
}

/**
 * Fetch the actual text content of a bill from its text URL.
 * Tries to get the formatted text version.
 */
export async function fetchBillText(textVersion: TextVersion): Promise<string | null> {
  // Prefer "Formatted Text" (HTML) format, fallback to others
  const htmlFormat = textVersion.formats.find(
    (f) => f.type === "Formatted Text" || f.type === "text/html"
  );
  const txtFormat = textVersion.formats.find((f) => f.type === "text/plain");
  const format = htmlFormat ?? txtFormat;

  if (!format) return null;

  try {
    const response = await fetch(format.url);
    if (!response.ok) return null;
    const html = await response.text();

    // Simple HTML to text conversion - strip tags for markdown
    return html
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, "```\n$1\n```")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<\/div>/gi, "\n")
      .replace(/<\/h[1-6]>/gi, "\n\n")
      .replace(/<h([1-6])[^>]*>/gi, (_, level) => "#".repeat(Number(level)) + " ")
      .replace(/<li[^>]*>/gi, "- ")
      .replace(/<\/li>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  } catch {
    return null;
  }
}
