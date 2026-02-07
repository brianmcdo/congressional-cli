// Congress.gov API response types

export interface ApiResponse<T> {
  pagination?: {
    count: number;
    next?: string;
  };
  request: {
    contentType: string;
    format: string;
  };
  bills?: T[];
  bill?: T;
  textVersions?: TextVersion[];
  summaries?: BillSummary[];
  actions?: BillAction[];
}

export interface BillListItem {
  congress: number;
  type: BillType;
  originChamber: string;
  originChamberCode: string;
  number: string;
  url: string;
  title: string;
  updateDate: string;
  updateDateIncludingText: string;
  latestAction: {
    actionDate: string;
    text: string;
    actionTime?: string;
  };
}

export interface BillDetail {
  number: string;
  updateDate: string;
  updateDateIncludingText: string;
  originChamber: string;
  type: BillType;
  introducedDate: string;
  congress: number;
  title: string;
  constitutionalAuthorityStatementText?: string;
  committees?: {
    count: number;
    url: string;
  };
  committeeReports?: {
    citation: string;
    url: string;
  }[];
  relatedBills?: {
    count: number;
    url: string;
  };
  actions?: {
    count: number;
    url: string;
  };
  sponsors?: BillSponsor[];
  cosponsors?: {
    count: number;
    countIncludingWithdrawnCosponsors: number;
    url: string;
  };
  policyArea?: {
    name: string;
  };
  subjects?: {
    count: number;
    url: string;
  };
  summaries?: {
    count: number;
    url: string;
  };
  textVersions?: {
    count: number;
    url: string;
  };
  amendments?: {
    count: number;
    url: string;
  };
  latestAction: {
    actionDate: string;
    text: string;
    actionTime?: string;
  };
  laws?: {
    type: string;
    number: string;
  }[];
  cboCostEstimates?: {
    pubDate: string;
    title: string;
    url: string;
    description: string;
  }[];
}

export interface BillSponsor {
  bioguideId: string;
  fullName: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  party: string;
  state: string;
  url: string;
  district?: number;
  isByRequest: string;
}

export interface BillSummary {
  actionDate: string;
  actionDesc: string;
  text: string;
  updateDate: string;
  versionCode: string;
}

export interface TextVersion {
  date: string | null;
  type: string;
  url: string;
  formats: {
    type: string;
    url: string;
  }[];
}

export interface BillAction {
  actionDate: string;
  actionTime?: string;
  text: string;
  type: string;
  actionCode?: string;
  sourceSystem: {
    code: number;
    name: string;
  };
  committees?: {
    systemCode: string;
    name: string;
    url: string;
  }[];
  recordedVotes?: {
    rollNumber: number;
    url: string;
    chamber: string;
    congress: number;
    date: string;
    sessionNumber: number;
  }[];
}

export type BillType = "HR" | "S" | "HJRES" | "SJRES" | "HCONRES" | "SCONRES" | "HRES" | "SRES";

export const BILL_TYPES: BillType[] = ["HR", "S", "HJRES", "SJRES", "HCONRES", "SCONRES", "HRES", "SRES"];

export const BILL_TYPE_LABELS: Record<BillType, string> = {
  HR: "House Bill",
  S: "Senate Bill",
  HJRES: "House Joint Resolution",
  SJRES: "Senate Joint Resolution",
  HCONRES: "House Concurrent Resolution",
  SCONRES: "Senate Concurrent Resolution",
  HRES: "House Simple Resolution",
  SRES: "Senate Simple Resolution",
};

export interface FetchBillsOptions {
  congress?: number;
  type?: BillType;
  limit?: number;
  offset?: number;
  fromDateTime?: string;
  toDateTime?: string;
  sort?: "updateDate+asc" | "updateDate+desc";
}

export interface SearchBillsOptions {
  query: string;
  congress?: number;
  limit?: number;
  offset?: number;
}
