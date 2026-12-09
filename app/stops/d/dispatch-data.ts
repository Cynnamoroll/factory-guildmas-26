export const REPO_URL = "https://github.com/omacom/omarchy";
export const REPO_SLUG = "omacom/omarchy";

export const RUN_STARTED_AT = "2026-12-09T05:28:32.152Z";
export const CHECKED_AT = "2026-12-09T05:28:36Z";
export const MERGED_WINDOW_START = "2026-12-02T05:28:36Z";
export const STALE_CUTOFF = "2026-11-09T05:28:36Z";

export const MERGED_TOTAL = 214;
export const STALE_TOTAL = 1699;
export const COMBINED_TOTAL = MERGED_TOTAL + STALE_TOTAL;

export const CONDUCTOR_SUMMARY =
  "Droid checks public Omarchy activity and turns recent merges and long-waiting issues into a source-linked midnight dispatch.";

export interface MergedPrSample {
  number: number;
  url: string;
  order: string;
}

export interface StaleIssueSample {
  number: number;
  url: string;
  order: string;
  updatedAt: string;
  updatedLabel: string;
}

export const MERGED_PR_SAMPLES: MergedPrSample[] = [
  { number: 22529, url: `${REPO_URL}/pull/22529`, order: "01" },
  { number: 22028, url: `${REPO_URL}/pull/22028`, order: "02" },
  { number: 22472, url: `${REPO_URL}/pull/22472`, order: "03" },
  { number: 22435, url: `${REPO_URL}/pull/22435`, order: "04" },
  { number: 22476, url: `${REPO_URL}/pull/22476`, order: "05" },
];

export const STALE_ISSUE_SAMPLES: StaleIssueSample[] = [
  {
    number: 1692,
    url: `${REPO_URL}/issues/1692`,
    order: "01",
    updatedAt: "2025-09-16T17:53:10Z",
    updatedLabel: "Sep 16, 2025 · 17:53:10 UTC",
  },
  {
    number: 2798,
    url: `${REPO_URL}/issues/2798`,
    order: "02",
    updatedAt: "2025-12-04T17:21:06Z",
    updatedLabel: "Dec 4, 2025 · 17:21:06 UTC",
  },
  {
    number: 1434,
    url: `${REPO_URL}/issues/1434`,
    order: "03",
    updatedAt: "2025-12-31T15:03:15Z",
    updatedLabel: "Dec 31, 2025 · 15:03:15 UTC",
  },
  {
    number: 4056,
    url: `${REPO_URL}/issues/4056`,
    order: "04",
    updatedAt: "2026-01-04T11:09:49Z",
    updatedLabel: "Jan 4, 2026 · 11:09:49 UTC",
  },
  {
    number: 2043,
    url: `${REPO_URL}/issues/2043`,
    order: "05",
    updatedAt: "2026-01-31T21:38:46Z",
    updatedLabel: "Jan 31, 2026 · 21:38:46 UTC",
  },
];

export const PROOF_FACTS = [
  {
    label: "Factory Automation",
    value: "Guildmas · Midnight Dispatch (self-hosted proof)",
    detail: "Private, paused after 1 verified manual run on the registered omarchy computer.",
  },
  {
    label: "Recorded Run Status",
    value: "success · started 2026-12-09T05:28:32.152Z",
    detail: "Source queries executed at 2026-12-09T05:28:36Z; original hosted automation left untouched and paused (0 runs).",
  },
  {
    label: "Public Data Source",
    value: "github.com/omacom/omarchy (anonymous GitHub Search API)",
    detail: "Read-only public queries with no credentials, private session URLs, account IDs, or issue bodies.",
  },
  {
    label: "Query Completeness",
    value: "incomplete_results: false on both searches",
    detail: "Independently rechecked via HTTP 200 public queries matching 214 merged PRs, 1,699 stale issues, and all 10 links.",
  },
  {
    label: "Snapshot Disclosure",
    value: "Verified static snapshot (not a live feed)",
    detail: "Counts reflect repository state at capture time and may change with subsequent activity or GitHub indexing.",
  },
] as const;

export const ORNAMENT_GIFT_TAGS = {
  vercel: {
    title: "Vercel",
    note: "Deployed for the Night Shift",
    accent: "#e2ebf4",
  },
  factory: {
    title: "Factory",
    note: "Built in parallel with Droid",
    accent: "#f3c46b",
  },
  e2e: {
    title: "E2E (e2e.com)",
    note: "Verified like a real rider",
    accent: "#74e8b6",
  },
  omarchy: {
    title: "Omarchy",
    note: "Powered on Linux night & day",
    accent: "#94c973",
  },
} as const;
