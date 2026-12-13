export type Metric = { value: string; label: string };
export type LinkItem = { label: string; href: string };

export type Project = {
  slug: string;
  /** id of the film stop that presents this project; case-study pages link back to it */
  stop: string;
  index: string;
  category: string;
  title: string;
  shortTitle: string;
  summary: string;
  narrative: string[];
  role: string;
  period: string;
  stack: string[];
  metrics?: Metric[];
  links: LinkItem[];
  image?: string;
  gallery?: string[];
  accent: "aqua" | "amber" | "silver";
  featured?: boolean;
};

export const profile = {
  name: "Walid Ibne Hasan",
  title: "Backend & Data Platform Engineer",
  location: "Bangladesh · working US & EU hours",
  email: "walid.ibne.hasan@gmail.com",
  github: "https://github.com/Walid-IbneHasan",
  linkedin: "https://www.linkedin.com/in/walid-ibne-hasan",
  headline: "I build the layer between raw data and decisions.",
  intro:
    "Backend and data-platform engineer working across schema design, FastAPI services, PostgreSQL performance, ETL, caching, AWS infrastructure, delivery pipelines, observability and security.",
  roles: [
    "Data Platform Engineer at Remote Integrity",
    "Founder & CEO of CodeNerve",
    "Former full-stack and backend engineer",
  ],
};

export const employment = [
  {
    company: "Remote Integrity",
    role: "Data Platform Engineer",
    period: "Jul 2025 — Present",
    copy:
      "Building a multi-tenant environmental-data platform for European government regulators: data ingestion, FastAPI services, PostgreSQL, cache architecture, AWS, CI/CD, observability and security hardening.",
  },
  {
    company: "CodeNerve",
    role: "Founder & CEO",
    period: "Present",
    copy:
      "Leading a systems-focused technology company building backend platforms, data pipelines, automation, cloud infrastructure and high-end web experiences, aimed at teams in the US, Canada and Europe.",
  },
  {
    company: "Zero Byte",
    role: "Software Engineer",
    period: "Feb 2024 — Jun 2024",
    copy:
      "Sole backend engineer across production commerce and education platforms; integrated payments, logistics, SMS, queues and data stores while leading a nine-person delivery team.",
  },
  {
    company: "Achintya Solutions",
    role: "Next.js Intern",
    period: "Apr 2024 — Jul 2024",
    copy:
      "Resolved a campaign-blocking frontend defect and integrated production APIs with Redux Toolkit Query.",
  },
];

export const projects: Project[] = [
  {
    slug: "deltaflow",
    stop: "deltaflow",
    index: "01",
    category: "Flagship · Database systems",
    title: "Deltaflow",
    shortTitle: "Deltaflow",
    summary:
      "Incremental view maintenance over PostgreSQL CDC — live relational results without rerunning the full query.",
    narrative: [
      "Deltaflow reads PostgreSQL logical replication, converts row changes into signed relational deltas and keeps ordinary result tables current with work proportional to each change.",
      "The system includes a hand-written wire protocol and pgoutput decoder, delta algebra for joins and aggregates, RocksDB-backed state, exactly-once crash recovery, advisory-lock ownership and epoch fencing.",
      "Correctness is treated as an executable property: result tables are compared with PostgreSQL after every commit, with integration, property, mutation, TLS and chaos tests around the engine.",
    ],
    role: "Creator and sole engineer",
    period: "2026 — Present",
    stack: ["Python 3.12", "PostgreSQL CDC", "pgoutput", "RocksDB", "Prometheus", "Next.js", "Hypothesis"],
    metrics: [
      { value: "≤0.2s", label: "p99 freshness" },
      { value: "1,150/s", label: "measured changes" },
      { value: "421", label: "tests" },
      { value: "~3s", label: "worker failover" },
    ],
    links: [
      { label: "GitHub", href: "https://github.com/Walid-IbneHasan/Deltaflow" },
      { label: "PyPI", href: "https://pypi.org/project/deltaflow-pg/" },
    ],
    accent: "aqua",
    featured: true,
  },
  {
    slug: "remote-integrity",
    stop: "remote-integrity",
    index: "02",
    category: "Production · Environmental data",
    title: "Remote Integrity",
    shortTitle: "Remote Integrity",
    summary:
      "A production environmental-data platform that turns fragmented European regulatory datasets into evidence for inspection and enforcement.",
    narrative: [
      "I build and operate the backend and infrastructure across FastAPI microservices, PostgreSQL, Valkey, Next.js, nginx and AWS.",
      "The platform reconciles company registries, industrial activity codes, substances and measurements into a queryable product used to prioritize the sites most relevant to water quality.",
      "My work covers data pipelines, query planning, multi-tenant isolation, caching, deployment, monitoring, security hardening and safe dataset replacement.",
    ],
    role: "Data Platform Engineer",
    period: "Jul 2025 — Present",
    stack: ["FastAPI", "PostgreSQL", "pandas", "PyArrow", "Valkey", "AWS", "Docker", "Prometheus"],
    metrics: [
      { value: "<1s", label: "cached aggregates" },
      { value: "1,793", label: "full match set" },
      { value: "40+", label: "scoped query sites" },
      { value: "19", label: "production containers" },
    ],
    links: [],
    accent: "aqua",
    featured: true,
  },
  {
    slug: "codenerve",
    stop: "codenerve",
    index: "03",
    category: "Company · Founder & CEO",
    title: "CodeNerve",
    shortTitle: "CodeNerve",
    summary:
      "A systems-focused technology company building backend platforms, data products, automation, cloud infrastructure and digital experiences.",
    narrative: [
      "I founded CodeNerve to bring production engineering discipline to companies that need more than a polished interface.",
      "The company works across APIs, ETL, queues, databases, deployment, desktop tools and front-end experiences — with delivery shaped around US, Canadian and European teams.",
      "CodeNerve is also where I turn repeated client problems into reusable engineering systems and a stronger operating process.",
    ],
    role: "Founder & CEO",
    period: "Present",
    stack: ["Product strategy", "Engineering leadership", "Backend", "Data", "Automation", "Cloud", "Web"],
    links: [
      { label: "Visit CodeNerve", href: "https://www.codenerve.net/" },
      { label: "Instagram", href: "https://www.instagram.com/codenerve_/" },
    ],
    image: "/m/sites/codenerve.webp",
    accent: "amber",
    featured: true,
  },
  {
    slug: "ielts-desktop",
    stop: "ielts",
    index: "04",
    category: "Desktop product · Offline first",
    title: "IELTS Desktop System",
    shortTitle: "IELTS Desktop",
    summary:
      "An offline-first IELTS examination platform with admin and student modes, LAN synchronization, live monitoring and signed exam packs.",
    narrative: [
      "The application runs as a native Tauri desktop product with a React/TypeScript interface and local SQLite storage.",
      "Administrators assemble exams, manage question banks, monitor sessions and grade writing. Students take listening, reading and writing modules with autosave and crash recovery.",
      "Signed ZIP exam packs allow fully offline distribution, while LAN synchronization reconnects results and live progress when an administrator is available.",
    ],
    role: "Product architect and engineer",
    period: "2026",
    stack: ["Tauri", "Rust", "React", "TypeScript", "SQLite", "WebSockets", "Recharts"],
    links: [],
    image: "/m/ielts/admin-dashboard.webp",
    gallery: [
      "/m/ielts/admin-dashboard.webp",
      "/m/ielts/listening-exam.webp",
      "/m/ielts/drag-drop.webp",
      "/m/ielts/completion-question.webp",
      "/m/ielts/settings.webp",
    ],
    accent: "silver",
    featured: true,
  },
  {
    slug: "liveshorts",
    stop: "automation",
    index: "05",
    category: "Automation · Creator operations",
    title: "LiveShorts",
    shortTitle: "LiveShorts",
    summary:
      "A completely automated YouTube Shorts pipeline that prepares and uploads videos every day without manual publishing work.",
    narrative: [
      "LiveShorts is built around unattended daily operation: content preparation, metadata, scheduling and YouTube publishing run as one repeatable workflow.",
      "The portfolio representation focuses on orchestration, reliability and credential-safe automation rather than exposing channel tokens or private publishing configuration.",
    ],
    role: "Creator and automation engineer",
    period: "2026",
    stack: ["YouTube Data API", "OAuth", "Media automation", "Scheduling"],
    links: [{ label: "Project policies", href: "https://github.com/Walid-IbneHasan/liveshorts" }],
    image: "/m/automation/liveshorts.webp",
    accent: "amber",
  },
  {
    slug: "workflow-automation",
    stop: "automation",
    index: "06",
    category: "Automation · Data workflows",
    title: "Workflow Automation Systems",
    shortTitle: "Automation Systems",
    summary:
      "Event-driven marketing alerts and sports-performance workflows that remove repetitive analysis and reporting work.",
    narrative: [
      "The HubSpot repeat-open workflow filters bot and privacy-proxy opens, tracks per-contact/per-email thresholds and sends one deduplicated alert when intent becomes meaningful.",
      "The VALD workflow drives browser capture across teams and athletes, avoids duplicate images, produces structured AI analysis and compiles individualized training documents.",
      "Both systems are presented without customer identities, portal identifiers, athlete data or credentials.",
    ],
    role: "Automation engineer",
    period: "2025 — 2026",
    stack: ["Python", "JavaScript", "Playwright", "HubSpot", "OpenAI", "Document generation"],
    links: [
      { label: "HubSpot notifier", href: "https://github.com/Walid-IbneHasan/Hubspot-Email-Reopen-Notifier" },
      { label: "VALD automation", href: "https://github.com/Walid-IbneHasan/VALD-Data-Scrapping-And-Workflow-Automation" },
    ],
    accent: "amber",
  },
  {
    slug: "data-intelligence",
    stop: "intelligence",
    index: "07",
    category: "Analytics · Decision surfaces",
    title: "Data Intelligence",
    shortTitle: "Data Intelligence",
    summary:
      "Power BI and product analytics that turn operational data into decisions, not decorative charts.",
    narrative: [
      "The U.S. Sales Performance dashboard moves from national totals into regional, state, industry and company-level questions through a single filterable surface.",
      "Environmental reporting work combines measurement, company and substance information to make inspection priorities understandable to non-technical stakeholders.",
    ],
    role: "Data analyst and platform engineer",
    period: "2025 — Present",
    stack: ["Power BI", "DAX", "PostgreSQL", "Apache Superset", "pandas", "Data modeling"],
    metrics: [
      { value: "$8.24M", label: "sales analyzed" },
      { value: "72.8K", label: "orders" },
      { value: "156", label: "companies" },
      { value: "50", label: "states" },
    ],
    links: [],
    image: "/m/bi/us-sales.webp",
    accent: "aqua",
  },
  {
    slug: "shipped-platforms",
    stop: "platforms",
    index: "08",
    category: "Selected work · Full-stack delivery",
    title: "Shipped Platforms",
    shortTitle: "Shipped Platforms",
    summary:
      "Production websites and commerce platforms spanning architecture, international services, heritage, healthcare and social impact.",
    narrative: [
      "The collection demonstrates product design, full-stack implementation, payments, admin systems, content architecture, deployment and sustained production ownership.",
      "Each platform responds to a different operating constraint rather than repeating one visual template.",
    ],
    role: "Designer and engineer",
    period: "2025 — Present",
    stack: ["Next.js", "SvelteKit", "NestJS", "Fastify", "PostgreSQL", "Prisma", "bKash", "Three.js"],
    links: [
      { label: "Samara", href: "https://www.samarafarhinsneha.com/" },
      { label: "Bengal Port", href: "https://www.bengalport.com/" },
      { label: "Saima's Vintage", href: "https://saimasvintage.com/" },
      { label: "Khorki Darbar Sharif", href: "https://www.khorkidarbarsharif.com/" },
      { label: "Sandhani", href: "https://sandhanishsmcu.com/" },
    ],
    image: "/m/sites/samara.webp",
    gallery: [
      "/m/sites/samara.webp",
      "/m/sites/bengalport.webp",
      "/m/sites/saima.webp",
      "/m/sites/khorki.webp",
      "/m/sites/sandhani.webp",
    ],
    accent: "silver",
  },
];

export const technicalGroups = [
  { label: "Languages", items: "Python · SQL · TypeScript/JavaScript · C#" },
  { label: "Backend", items: "FastAPI · Django · DRF · ASP.NET Core · Celery · RabbitMQ · SQLAlchemy" },
  { label: "Data", items: "pandas · PyArrow · Parquet · ETL · Power BI · Superset · query planning" },
  { label: "Infrastructure", items: "AWS · Docker · Kubernetes · Terraform · GitHub Actions · nginx · Linux" },
  { label: "Reliability", items: "pytest · Prometheus · Grafana · Loki · Sentry · Semgrep · Trivy · OWASP" },
  { label: "Frontend", items: "React · Next.js · Redux Toolkit · Tailwind · GSAP · Three.js" },
];

/** Spoken languages shown in the contact panel. Source: CV. */
export const languages = [
  {
    label: "English",
    items: "IELTS Academic, overall band 7.5 (CEFR C1) · Listening 7.0 · Reading 7.5 · Writing 7.5 · Speaking 7.0 · September 2026",
  },
];

/** Remote Integrity: problems found in production and what changed. Source: CV. */
export const remoteLog = [
  {
    tag: "Performance",
    before: "Dashboards took 15–105 s and silently returned zeros",
    after: "Aggregates answer in under a second",
    detail:
      "Statement-timeout cancellations were being swallowed as empty results on top of 17 GB of TOAST-ed array columns. Replaced them with precomputed substance sets and single-flight cached aggregates.",
  },
  {
    tag: "Edge",
    before: "A hard 150-row ceiling on the core workflow",
    after: "The full 1,793-company match is usable",
    detail:
      "An 8 KB nginx request-line limit was rejecting large filter payloads at the edge, invisible from localhost. URL-passed id lists became content-addressed 58-byte cache handles with infinite scroll.",
  },
  {
    tag: "Multi-tenancy",
    before: "Every new endpoint could forget to scope its rows",
    after: "Isolation is the default, enforced by the build",
    detail:
      "One central scope primitive applied across 40+ query sites, backed by static guard tests that fail the build when an endpoint skips scoping or caches a tenant's payload under a shared key.",
  },
  {
    tag: "Security",
    before: "Around 40 findings from an external security audit",
    after: "Closed, with least privilege throughout",
    detail:
      "Split database roles, every secret in SSM SecureString with KMS, verify-full TLS to the database, SSM-only access with no SSH or public ports, append-only audit triggers and fail-closed upload scanning.",
  },
  {
    tag: "Delivery",
    before: "Releases depended on manual steps",
    after: "One zero-touch pipeline with automatic rollback",
    detail:
      "20+ required CI checks on native arm64 builders, migrations applied before the image swap, rollback when a container fails its healthcheck, Prometheus/Grafana/Loki monitoring and nightly encrypted backups.",
  },
];

/**
 * `shot` is Walid's own capture for each system; `caption` says what the picture shows.
 * LiveShorts wording follows its dashboard: it records authorised streams, cuts the best moments
 * into Shorts and posts them to YouTube, in four stages (capture, analysis, production, upload).
 */
export const automations = [
  {
    code: "A/01",
    title: "LiveShorts",
    summary: "Records authorised streams, cuts the best moments into Shorts and posts them to YouTube on a schedule, with no manual publishing.",
    detail: "Built for unattended operation: capture, analysis, production and upload run as one pipeline with a publishing schedule, and channel credentials are kept out of the code.",
    steps: ["Capture authorised streams", "Find the best moments", "Produce the Short", "Upload on schedule"],
    link: { label: "Project page", href: "https://github.com/Walid-IbneHasan/liveshorts" },
    shot: "/m/automation/liveshorts.webp",
    alt: "LiveShorts Studio channel dashboard",
    caption: "LiveShorts Studio · channel dashboard",
  },
  {
    code: "A/02",
    title: "HubSpot intent signal",
    summary: "Alerts sales the first time a contact genuinely re-opens the same marketing email, and only once.",
    detail: "Filters bot and privacy-proxy opens, tracks a threshold per contact and per email, and sends one deduplicated alert when the interest is real.",
    steps: ["Receive the open event", "Reject bot and privacy-proxy opens", "Count real repeat opens", "Notify once per contact and email"],
    link: { label: "Repository", href: "https://github.com/Walid-IbneHasan/Hubspot-Email-Reopen-Notifier" },
    shot: "/m/automation/hubspot.webp",
    alt: "HubSpot Marketing Email analytics",
    caption: "HubSpot · Marketing Email analytics, where the open events come from",
  },
  {
    code: "A/03",
    title: "VALD performance workflow",
    summary: "Captures athlete test data team by team, analyses it and writes an individual training document for each athlete.",
    detail: "Drives browser capture across teams and athletes, skips duplicate images, produces structured AI analysis and compiles an individual training document.",
    steps: ["Select teams", "Capture every test chart", "Remove duplicate images", "Analyse and build the report"],
    link: { label: "Repository", href: "https://github.com/Walid-IbneHasan/VALD-Data-Scrapping-And-Workflow-Automation" },
    shot: "/m/automation/vald.webp",
    alt: "VALD Performance website",
    caption: "VALD Performance · the testing platform this workflow reads from",
  },
];

export const platforms = [
  { name: "Samara Farhin Sneha", kind: "Architecture portfolio", href: "https://www.samarafarhinsneha.com/", image: "/m/sites/samara.webp" },
  { name: "Bengal Port", kind: "International services", href: "https://www.bengalport.com/", image: "/m/sites/bengalport.webp" },
  { name: "Saima's Vintage", kind: "Commerce", href: "https://saimasvintage.com/", image: "/m/sites/saima.webp" },
  { name: "Khorki Darbar Sharif", kind: "Heritage", href: "https://www.khorkidarbarsharif.com/", image: "/m/sites/khorki.webp" },
  { name: "Sandhani", kind: "Social impact", href: "https://sandhanishsmcu.com/", image: "/m/sites/sandhani.webp" },
];
