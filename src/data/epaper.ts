export type PublicationCategory =
  | "National Dailies"
  | "Business & Finance"
  | "International"
  | "Regional"
  | "Magazines"
  | "Opinion";

export const PUBLICATION_CATEGORIES: PublicationCategory[] = [
  "National Dailies",
  "Business & Finance",
  "International",
  "Regional",
  "Magazines",
  "Opinion",
];

export const SUGGESTED_PUBLICATIONS: Array<{
  name: string;
  category: PublicationCategory;
  kind?: "newspaper" | "magazine";
}> = [
  { name: "The Hindu", category: "National Dailies", kind: "newspaper" },
  { name: "Hindustan Times", category: "National Dailies", kind: "newspaper" },
  { name: "The New York Times", category: "International", kind: "newspaper" },
  {
    name: "The Economic Times",
    category: "Business & Finance",
    kind: "newspaper",
  },
  { name: "The Indian Express", category: "National Dailies", kind: "newspaper" },
  { name: "Mint", category: "Business & Finance", kind: "newspaper" },
];

export const SUGGESTED_MAGAZINES: Array<{
  name: string;
  category: PublicationCategory;
  kind: "magazine";
}> = [
  { name: "The Economist", category: "Magazines", kind: "magazine" },
  { name: "Frontline", category: "Magazines", kind: "magazine" },
  { name: "India Today", category: "Magazines", kind: "magazine" },
  { name: "Outlook", category: "Magazines", kind: "magazine" },
  { name: "Forbes", category: "Magazines", kind: "magazine" },
  { name: "The New Yorker", category: "Magazines", kind: "magazine" },
];

export interface PdfTextBox {
  id: string;
  text: string;
  /** Percentage coordinates (0-100) relative to the rendered page image. */
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface ReaderHighlight {
  id: string;
  pageId: string;
  word: string;
  context: string;
  color: "amber" | "cobalt" | "sage";
  note?: string;
  createdAt: string;
}

export interface NewspaperArticle {
  id: string;
  section: string;
  kicker: string;
  headline: string;
  byline: string;
  dateline: string;
  summary: string;
  paragraphs: string[];
  colSpan?: 1 | 2;
}

export interface NewspaperPage {
  id: string;
  pageNumber: number;
  section: string;
  label: string;
  kind: "broadsheet" | "uploaded";
  imageUrl?: string;
  thumbnailUrl?: string;
  extractedText?: string;
  textBoxes?: PdfTextBox[];
  articles?: NewspaperArticle[];
}

export interface NewspaperEdition {
  id: string;
  publication: string;
  category: PublicationCategory;
  name: string;
  city: string;
  date: string;
  isUploaded?: boolean;
  sourceFileName?: string;
  /** Optional direct URL to the original PDF for razor-sharp vector & Adobe Embed rendering. */
  pdfUrl?: string;
  pages: NewspaperPage[];
}

export interface EditionSummary {
  id: string;
  publication: string;
  category: PublicationCategory;
  name: string;
  city: string;
  date: string;
  isUploaded?: boolean;
  pageCount: number;
  coverThumbnailUrl?: string;
  coverHeadline?: string;
  coverSummary?: string;
  searchText: string;
}

export interface EditionMetadataPatch {
  publication?: string;
  category?: PublicationCategory;
  name?: string;
  city?: string;
  date?: string;
  sectionRules?: Array<{ from: number; to: number; section: string }>;
}

export interface ServerStorageStatus {
  persistent: boolean;
  provider: "vercel-blob" | "local-disk" | "vercel-tmp-ephemeral";
}

/**
 * Builds a lightweight searchable summary from a full edition without retaining
 * heavy per-page text boxes or article arrays.
 */
export function buildEditionSummary(
  ed: NewspaperEdition,
  isUploadedOverride?: boolean
): EditionSummary {
  const cover = ed.pages[0];
  const searchParts: string[] = [];
  for (const p of ed.pages) {
    if (p.extractedText) searchParts.push(p.extractedText.slice(0, 600));
    for (const a of p.articles ?? []) {
      searchParts.push(a.headline, a.summary);
    }
  }

  return {
    id: ed.id,
    publication: ed.publication,
    category: ed.category,
    name: ed.name,
    city: ed.city,
    date: ed.date,
    isUploaded: isUploadedOverride ?? ed.isUploaded,
    pageCount: ed.pages.length,
    coverThumbnailUrl: cover?.thumbnailUrl || cover?.imageUrl,
    coverHeadline: cover?.articles?.[0]?.headline,
    coverSummary: cover?.articles?.[0]?.summary,
    searchText: searchParts.join(" ").slice(0, 4000),
  };
}

/** Normalizes a clicked or typed token for highlight matching and dictionary lookup. */
export function normalizeLookupToken(token: string): string {
  return token
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9'-]+$/g, "");
}

export const DEFAULT_PUBLICATION_NAME = "The Daily Broadsheet";

export const SAMPLE_EDITIONS: NewspaperEdition[] = [
  {
    id: "delhi-2026-12-01",
    publication: "The Daily Broadsheet",
    category: "National Dailies",
    name: "Delhi Edition",
    city: "New Delhi",
    date: "2026-12-01",
    pages: [
      {
        id: "del-p1",
        pageNumber: 1,
        section: "Front Page",
        label: "Front Page",
        kind: "broadsheet",
        articles: [
          {
            id: "del-a1",
            section: "Front Page",
            kicker: "Infrastructure",
            headline:
              "Regional rail corridors expand overnight freight capacity across northern hubs",
            byline: "Meera Nair",
            dateline: "New Delhi",
            summary:
              "Dedicated freight sidings and automated signalling cut turnaround times by 28 percent across four intermodal terminals",
            colSpan: 2,
            paragraphs: [
              "Logistics operators along the northern industrial belt recorded faster turnaround times this quarter after four intermodal rail terminals switched to automated night-window dispatch.",
              "Officials overseeing the corridor said the upgrade separates heavy container traffic from morning commuter schedules, reducing bottleneck delays at junction yards outside New Delhi and Jaipur.",
              "Regional manufacturers welcomed the predictable arrival windows, noting that cold-chain and agricultural shipments have already shifted back from highway haulage to scheduled rail.",
            ],
          },
          {
            id: "del-a2",
            section: "Front Page",
            kicker: "Urban Policy",
            headline: "Municipal water boards publish live reservoir telemetry",
            byline: "Raghavendra Rao",
            dateline: "New Delhi",
            summary:
              "Hourly intake and treatment metrics are now open to civic researchers and ward committees",
            colSpan: 1,
            paragraphs: [
              "Three metropolitan water utilities began publishing hourly reservoir levels and distribution pressure readings on a shared public ledger.",
              "Engineers say the open telemetry helps ward-level maintenance teams spot pipeline pressure drops before morning peak demand.",
            ],
          },
          {
            id: "del-a3",
            section: "Front Page",
            kicker: "Education",
            headline: "Public libraries extend evening reading room hours",
            byline: "Ananya Sen",
            dateline: "New Delhi",
            summary:
              "Twelve district branches will remain open until 22:00 with quiet study desks and archival access",
            colSpan: 1,
            paragraphs: [
              "Municipal library boards approved extended evening hours across twelve district reading rooms following a six-month pilot.",
              "Readers can now reserve quiet study desks and consult digitized regional newspaper archives without prior institutional membership.",
            ],
          },
        ],
      },
      {
        id: "del-p2",
        pageNumber: 2,
        section: "National",
        label: "National",
        kind: "broadsheet",
        articles: [
          {
            id: "del-a4",
            section: "National",
            kicker: "Energy",
            headline:
              "Grid operators test battery reserves for coastal substations",
            byline: "Karthik Subramanian",
            dateline: "Chennai",
            summary:
              "Utility-scale lithium-iron-phosphate banks stabilize evening peak loads across southern coastal feeders",
            colSpan: 2,
            paragraphs: [
              "State transmission planners completed load-balancing trials at two coastal substations using modular battery storage arrays.",
              "The installations absorb midday solar surpluses and discharge during evening demand peaks without requiring diesel peaker units.",
            ],
          },
        ],
      },
      {
        id: "del-p3",
        pageNumber: 3,
        section: "Business",
        label: "Business",
        kind: "broadsheet",
        articles: [
          {
            id: "del-a6",
            section: "Business",
            kicker: "Markets",
            headline:
              "Small-cap industrial exporters report steady order books",
            byline: "Siddharth Kulkarni",
            dateline: "Mumbai",
            summary:
              "Precision tooling and electrical component suppliers cite domestic grid spending as a primary driver",
            colSpan: 2,
            paragraphs: [
              "Mid-sized engineering firms reported balanced quarterly margins as domestic transmission and railway procurement offset slower European demand.",
              "Factory utilization rates across Pune and Coimbatore averaged 81 percent in the latest manufacturing survey.",
            ],
          },
        ],
      },
      {
        id: "del-p4",
        pageNumber: 4,
        section: "Editorial",
        label: "Editorial",
        kind: "broadsheet",
        articles: [
          {
            id: "del-a7",
            section: "Editorial",
            kicker: "Leader",
            headline: "Why open civic data outlasts single dashboards",
            byline: "Editorial Board",
            dateline: "New Delhi",
            summary:
              "Publishing raw, timestamped measurements lets communities verify progress long after launch day",
            colSpan: 2,
            paragraphs: [
              "Public infrastructure projects often arrive with glossy summary portals that fall silent once ribbon-cutting ends. What endures instead is plain, timestamped measurement.",
              "When water boards, transit agencies, and libraries publish consistent records in open formats, journalists, students, and neighbourhood groups can inspect trends independently.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "delhi-2026-11-30",
    publication: "The Daily Broadsheet",
    category: "National Dailies",
    name: "Delhi Edition",
    city: "New Delhi",
    date: "2026-11-30",
    pages: [
      {
        id: "del-prev-p1",
        pageNumber: 1,
        section: "Front Page",
        label: "Front Page",
        kind: "broadsheet",
        articles: [
          {
            id: "del-prev-a1",
            section: "Front Page",
            kicker: "Transit",
            headline:
              "Metro interchange concourses add step-free baggage corridors",
            byline: "Meera Nair",
            dateline: "New Delhi",
            summary:
              "Redesigned transfer walkways link suburban rail platforms directly with airport express gates",
            colSpan: 2,
            paragraphs: [
              "Commuters transferring between suburban rail and airport express lines gained wide step-free concourses across three central interchange stations.",
              "Station planners widened escalator landings and added tactile floor guides along the entire 400-metre link.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "ledger-biz-2026-12-01",
    publication: "The Metropolitan Ledger",
    category: "Business & Finance",
    name: "Mumbai Markets",
    city: "Mumbai",
    date: "2026-12-01",
    pages: [
      {
        id: "ml-p1",
        pageNumber: 1,
        section: "Front Page",
        label: "Front Page",
        kind: "broadsheet",
        articles: [
          {
            id: "ml-a1",
            section: "Front Page",
            kicker: "Banking",
            headline:
              "Treasury desks adjust liquidity buffers ahead of quarterly settlement",
            byline: "Vikramaditya Joshi",
            dateline: "Mumbai",
            summary:
              "Short-term money market yields stayed range-bound as commercial banks balanced overnight repo demand",
            colSpan: 2,
            paragraphs: [
              "Primary dealers noted steady institutional bidding across 91-day treasury bills during the morning auction window.",
              "Corporate treasurers kept working-capital credit lines conservative ahead of year-end tax outflows.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "dispatch-intl-2026-12-01",
    publication: "Global Dispatch",
    category: "International",
    name: "London & New York",
    city: "London",
    date: "2026-12-01",
    pages: [
      {
        id: "gd-p1",
        pageNumber: 1,
        section: "Front Page",
        label: "Front Page",
        kind: "broadsheet",
        articles: [
          {
            id: "gd-a1",
            section: "Front Page",
            kicker: "Maritime",
            headline:
              "North Atlantic ports expand shore-power berths for container vessels",
            byline: "Clara Lindqvist",
            dateline: "Rotterdam",
            summary:
              "High-voltage dockside hookups cut auxiliary diesel emissions while ships unload cargo",
            colSpan: 2,
            paragraphs: [
              "Port authorities across Rotterdam and Halifax commissioned four high-capacity shore-power berths for transatlantic container fleets.",
              "Shipping lines operating hybrid-ready hulls can now shut down auxiliary generators within twenty minutes of mooring.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "meridian-mag-2026-12-01",
    publication: "The Meridian Review",
    category: "Magazines",
    name: "December 2026 · Issue 14",
    city: "Quarterly",
    date: "2026-12-01",
    pages: [
      {
        id: "mr-p1",
        pageNumber: 1,
        section: "Cover",
        label: "Cover",
        kind: "broadsheet",
        articles: [
          {
            id: "mr-a1",
            section: "Cover",
            kicker: "Long Read",
            headline:
              "Inside the quiet revival of regional print workshops and bookbinding",
            byline: "Radhika Menon",
            dateline: "Kochi",
            summary:
              "Independent presses across southern coastal towns combine archival cotton paper with modern digital typesetting",
            colSpan: 2,
            paragraphs: [
              "In a converted warehouse two streets back from the harbour, letterpress cylinders run beside calibrated digital proofers, producing quarterly journals in editions of three thousand.",
              "Editors say readers increasingly value slow, curated essays printed on tactile stock alongside clean digital archives.",
            ],
          },
        ],
      },
      {
        id: "mr-p2",
        pageNumber: 2,
        section: "Features",
        label: "Features",
        kind: "broadsheet",
        articles: [
          {
            id: "mr-a2",
            section: "Features",
            kicker: "Architecture",
            headline: "Timber roofs and passive cooling in civic libraries",
            byline: "Sanjay Kulkarni",
            dateline: "Pune",
            summary:
              "Daylit reading rooms cut midday cooling loads without mechanical chillers",
            colSpan: 2,
            paragraphs: [
              "High clerestory louvers and lime-plastered masonry walls keep reading desks four degrees cooler during peak summer afternoons.",
            ],
          },
        ],
      },
    ],
  },
];
