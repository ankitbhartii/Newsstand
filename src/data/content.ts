export interface NavLink {
  label: string;
  href: string;
}

export interface InspectorLayer {
  id: string;
  index: string;
  name: string;
  file: string;
  renderMode: string;
  paddingToken: string;
  summary: string;
  lines: string[];
}

export interface FeatureItem {
  id: string;
  index: string;
  title: string;
  description: string;
}

export interface ShowcaseTab {
  id: string;
  label: string;
  shortcut: string;
  headline: string;
  description: string;
  highlights: string[];
  codeSnippet: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const SITE_CONFIG = {
  brandName: "NovaPage",
  titleSuffix: "Single-page Next.js drafting starter",
  heroHeadline: "One route, deliberate sections",
  description:
    "A single-page Next.js starter organized around strict spacing tokens, typed section data, and interactive client islands",
};

export const NAV_LINKS: NavLink[] = [
  { label: "Architecture", href: "#features" },
  { label: "Workbench", href: "#showcase" },
  { label: "Notes", href: "#faq" },
  { label: "Contact", href: "#contact" },
];

export const HERO_SPECS = [
  { label: "Routing", value: "App Router" },
  { label: "Grid scale", value: "4px base" },
  { label: "Rendering", value: "Static + Client" },
];

export const INSPECTOR_LAYERS: InspectorLayer[] = [
  {
    id: "hero",
    index: "01",
    name: "Hero & Section Inspector",
    file: "src/components/Hero.tsx",
    renderMode: "Server + Client",
    paddingToken: "96px top / 24px pad",
    summary: "Asymmetric split framing the headline beside a live layer map",
    lines: [
      "export default function Home() {",
      "  return (",
      "    <main>",
      "      <Hero />",
      "      <Features />",
    ],
  },
  {
    id: "features",
    index: "02",
    name: "Architecture & Token Map",
    file: "src/components/Features.tsx",
    renderMode: "Server Component",
    paddingToken: "80px section / 24px card",
    summary: "Typed section rows driven from a single schema in src/data/content.ts",
    lines: [
      "export const FEATURES: FeatureItem[] = [",
      '  { index: "01", title: "Single-route anchor flow" },',
      '  { index: "02", title: "4px spacing cadence" },',
      '  { index: "03", title: "Isolated client islands" },',
      "];",
    ],
  },
  {
    id: "showcase",
    index: "03",
    name: "Interactive Workbench",
    file: "src/components/Showcase.tsx",
    renderMode: "Client Island",
    paddingToken: "16px outer / 8px inner",
    summary: "In-place tab switching and clipboard copy without page navigation",
    lines: [
      'const [activeId, setActiveId] = useState("structure");',
      "const activeTab = SHOWCASE_TABS.find(",
      "  (tab) => tab.id === activeId",
      ");",
    ],
  },
  {
    id: "contact",
    index: "04",
    name: "Validated Inquiry Sheet",
    file: "src/components/ContactSection.tsx",
    renderMode: "Client Island",
    paddingToken: "40px inputs / 8px radius",
    summary: "Client-side validation ready to wire to a Next.js Route Handler",
    lines: [
      "if (!trimmedName || !trimmedEmail.includes('@')) {",
      '  setError("Enter a name, valid email, and note");',
      "  return;",
      "}",
    ],
  },
];

export const FEATURES: FeatureItem[] = [
  {
    id: "single-page-flow",
    index: "01",
    title: "Anchor-driven single route",
    description:
      "Every section lives on the root route with offset scroll targets and zero page reloads",
  },
  {
    id: "typed-content",
    index: "02",
    title: "Single schema for copy",
    description:
      "Headlines, specs, and tab views stay decoupled inside src/data/content.ts",
  },
  {
    id: "client-islands",
    index: "03",
    title: "Scoped client interactivity",
    description:
      "Only the navigation drawer, inspector, tabs, FAQ, and form ship client JavaScript",
  },
  {
    id: "offline-fonts",
    index: "04",
    title: "Self-hosted typography",
    description:
      "IBM Plex Sans, IBM Plex Mono, and Instrument Serif bundle locally for offline builds",
  },
];

export const SHOWCASE_TABS: ShowcaseTab[] = [
  {
    id: "structure",
    label: "Project tree",
    shortcut: "1",
    headline: "Composed in one root entry",
    description:
      "Sections mount sequentially in src/app/page.tsx while content and interactive islands stay separated by folder",
    highlights: [
      "src/app/page.tsx mounts each section in reading order",
      "src/components/* isolates server and client UI blocks",
      "src/data/content.ts holds all typed page copy",
    ],
    codeSnippet: `src/
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── Navbar.tsx
│   ├── Hero.tsx
│   ├── Features.tsx
│   ├── Showcase.tsx
│   ├── FaqSection.tsx
│   ├── ContactSection.tsx
│   └── Footer.tsx
└── data/
    └── content.ts`,
  },
  {
    id: "customize",
    label: "Content schema",
    shortcut: "2",
    headline: "Swap copy without touching layout",
    description:
      "Update SITE_CONFIG, FEATURES, or SHOWCASE_TABS inside src/data/content.ts to adapt the page to your product",
    highlights: [
      "TypeScript interfaces catch missing fields at build time",
      "CSS tokens in globals.css govern paper, ink, and accent",
      "4px grid spacing keeps card and control proportions aligned",
    ],
    codeSnippet: `export const SITE_CONFIG = {
  brandName: "NovaPage",
  titleSuffix: "Single-page Next.js drafting starter",
  heroHeadline: "One route, deliberate sections",
  description: "Organized around strict spacing tokens and typed data",
};`,
  },
  {
    id: "commands",
    label: "Local workflow",
    shortcut: "3",
    headline: "Standard Next.js verification",
    description:
      "Run the development server, verify ESLint rules, or generate a static production bundle from the project directory",
    highlights: [
      "npm run dev starts the local Turbopack server",
      "npm run lint checks TypeScript and React rules",
      "npm run build compiles and prerenders static output",
    ],
    codeSnippet: `cd next-single-page-app
npm run lint
npm run build
npm run dev`,
  },
];

export const FAQS: FaqItem[] = [
  {
    id: "spa-routing",
    question: "How does section navigation work without multiple routes",
    answer:
      "All sections render inside the root route with matching element IDs and scroll-margin offsets so anchor links land cleanly below the sticky top bar.",
  },
  {
    id: "add-sections",
    question: "Where should new sections and copy be added",
    answer:
      "Add typed entries to src/data/content.ts, build the section component in src/components/, and mount it inside src/app/page.tsx.",
  },
  {
    id: "backend-api",
    question: "Can the inquiry form submit to a real endpoint",
    answer:
      "Yes. Add a Route Handler at src/app/api/contact/route.ts and send the validated payload from ContactSection.tsx with fetch.",
  },
];
