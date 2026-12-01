// Everything on the home page that comes from the résumé lives here, so it’s easy to edit.
// Keep it factual: nothing here should claim more than the résumés do. Product work comes from
// the Technical Product Manager résumé; the engineering rows come from the earlier engineering
// résumé and stay as proof that I can build what I plan. Products are described, never named.

export const PROFILE = {
  name: "Sarbjot Singh",
  title: "Technical product manager",
  email: "sarbjotvig@gmail.com",
  linkedin: "https://www.linkedin.com/in/sarbjotvig",
  github: "https://github.com/jotvig",
  resume: "/Sarbjot-Singh-Resume.pdf",
};

/** The five ways to read this page. Each one is a kind of role I’m applying for. */
export type Lens = "product" | "data" | "adtech" | "innovation" | "leadership";

export const LENSES: { id: Lens; label: string; role: string; summary: string }[] = [
  {
    id: "product",
    label: "Product",
    role: "Technical product management",
    summary: "Sole product manager for client-facing and internal products, from discovery to adoption.",
  },
  {
    id: "data",
    label: "Data",
    role: "Data products",
    summary: "SQL and Snowflake analysis to guide priorities, and pipelines handling about 7 million records a day.",
  },
  {
    id: "adtech",
    label: "AdTech",
    role: "Advertising technology",
    summary: "A self-serve ad platform, DSP and SSP integrations, and audience signals.",
  },
  {
    id: "innovation",
    label: "AI",
    role: "AI products",
    summary: "AI products from prototype to launch, including a client AI connector and AI reporting.",
  },
  {
    id: "leadership",
    label: "Leadership",
    role: "Product and team leadership",
    summary: "A five-person engineering team I lead, and a company-wide AI program I designed.",
  },
];

export const LENS_IDS = LENSES.map((l) => l.id);

export interface WorkItem {
  title: string;
  /** One line shown on the page; the points stay as the fuller record. */
  line: string;
  where: string;
  when: string;
  lenses: Lens[];
  points: string[];
  stack: string[];
  /** Internal link to a live demo, if there is one. */
  demo?: { to: string; label: string };
}

export const WORK: WorkItem[] = [
  {
    title: "A self-serve advertising platform",
    line: "Set the vision and roadmap, pitched it as the main growth bet, and onboarded 3 advertisers.",
    where: "RallyAd Media",
    when: "2023 to now",
    lenses: ["product", "adtech", "leadership"],
    points: [
      "Set the product vision for the company’s self-serve demand-side platform and pitched it to leadership as the primary growth bet.",
      "Own the roadmap and backlog; onboarded and demoed the platform to 3 advertisers.",
    ],
    stack: ["Product vision", "Roadmap", "Self-serve", "B2B SaaS"],
  },
  {
    title: "Client reporting, rebuilt",
    line: "A widget-based dashboard for 20 client users: new reports in under 48 hours, not 1–2 weeks.",
    where: "RallyAd Media",
    when: "2023 to now",
    lenses: ["product", "data", "adtech"],
    points: [
      "Rebuilt client reporting as a widget-based dashboard, cutting new-report turnaround from 1–2 weeks to under 48 hours.",
      "Launched a tracking-health report that shows clients whether each tracking pixel fires and passes transaction IDs.",
      "Defined KPIs and partnered with sales and account managers to drive adoption to 20 client users.",
    ],
    stack: ["Dashboards", "KPIs", "Launch", "Adoption"],
  },
  {
    title: "One roadmap for seven product lines",
    line: "About 40 open initiatives consolidated into a theme-based roadmap tied to company goals.",
    where: "RallyAd Media",
    when: "2023 to now",
    lenses: ["product", "leadership"],
    points: [
      "Built a theme-based roadmap tied to client retention, platform adoption, new-client growth and AI-native ad delivery.",
      "Consolidated about 40 open initiatives across 7 product lines.",
    ],
    stack: ["Roadmapping", "Prioritization", "Stakeholder management"],
  },
  {
    title: "Discovery, prototypes and experiments",
    line: "Interviews with clients and teams, prototypes on mock data, and A/B tests to lower client CPA.",
    where: "RallyAd Media",
    when: "2023 to now",
    lenses: ["product", "data", "innovation"],
    points: [
      "Lead discovery through interviews with clients, ad operations and account managers.",
      "Prototype on mock data to gather feedback before full investment.",
      "Ran A/B tests to lower client CPA, and used SQL and Snowflake analysis to guide prioritization.",
    ],
    stack: ["User interviews", "Prototyping", "A/B testing", "SQL", "Snowflake"],
  },
  {
    title: "Leading the team, shipping weekly",
    line: "A five-person engineering team on a weekly release cadence, with sign-off before every client release.",
    where: "RallyAd Media",
    when: "2023 to now",
    lenses: ["leadership", "product"],
    points: [
      "Lead a five-person engineering team and coordinate ad operations and design.",
      "Run a weekly release cadence with team and client demos; every client release is gated behind testing and stakeholder sign-off.",
    ],
    stack: ["Agile delivery", "Release management", "Code review"],
  },
  {
    title: "Advertising data pipelines",
    line: "Near-real-time and batch pipelines handling about 7 million records a day.",
    where: "RallyAd Media",
    when: "2023 to now",
    lenses: ["data", "adtech"],
    points: [
      "Design and maintain near-real-time and batch pipelines on AWS, Snowflake, Python and Airflow.",
      "Process about 7 million analytics records a day, separate from live ad-request traffic.",
      "Own architecture and modernization decisions across APIs, asynchronous workers, queues and cloud services.",
    ],
    stack: ["Python", "Airflow", "Snowflake", "AWS S3 · EC2 · RDS", "Parquet"],
  },
  {
    title: "Audience signals and bidding",
    line: "Segmentation, identity and contextual signals, plus an AI-assisted bidding proof of concept.",
    where: "RallyAd Media",
    when: "2023 to now",
    lenses: ["adtech", "data", "innovation"],
    points: [
      "Develop audience segmentation, identity and contextual signal pipelines: device and hashed identifiers, plus sports, news and weather inputs.",
      "Analyse DSP event logs to find high-performing audiences, informing delivery changes aimed at lower eCPA and more conversions.",
      "Built a proof of concept for AI-assisted real-time bidding optimization.",
    ],
    stack: ["SQL", "Snowflake", "Python", "Attribution", "Identity matching"],
  },
  {
    title: "DSP and SSP integrations",
    line: "Backend services connecting DSP and SSP workflows, including Basis and PubMatic.",
    where: "RallyAd Media",
    when: "2023 to now",
    lenses: ["adtech", "data"],
    points: [
      "Build advertising data and backend services that integrate DSP and SSP workflows, including Basis and PubMatic.",
      "Debug platform connections, ad-delivery issues and impression, click and conversion tracking.",
    ],
    stack: ["Python", "FastAPI", "REST APIs", "Ad serving", "CTV"],
  },
  {
    title: "ML and NLP in production",
    line: "Sentiment analysis and conversational chatbots, from data preparation to deployment.",
    where: "Netweb Software",
    when: "2019 to 2022",
    lenses: ["innovation", "data"],
    points: [
      "Delivered ML and NLP solutions, including sentiment analysis and Rasa chatbots, from data preparation to production.",
      "Managed the model lifecycle: feature engineering, training, evaluation, Flask API deployment, monitoring and retraining.",
    ],
    stack: ["Python", "Flask", "NLP", "Rasa", "Model evaluation"],
  },
];

export const EXPERIENCE = [
  {
    role: "IT Manager · sole product manager",
    org: "RallyAd Media",
    when: "Aug 2023 to now",
    note: "Sole product manager for client-facing and internal products; lead a five-person engineering team.",
  },
  {
    role: "Software Developer",
    org: "RallyAd Media",
    when: "Feb to Mar 2023",
    note: "REST APIs and Python integration services for external data.",
  },
  {
    role: "Senior Software Engineer",
    org: "Netweb Software, India",
    when: "Jul 2019 to Jul 2022",
    note: "ML and NLP solutions, enterprise integrations and reliability.",
  },
];

/** Only the first five items of each group show on the page. */
export const SKILLS: { lens: Lens; items: string[] }[] = [
  { lens: "product", items: ["Discovery", "Roadmaps", "Prototyping", "A/B testing", "Launch and adoption", "Requirements", "KPIs", "B2B SaaS"] },
  { lens: "data", items: ["SQL", "Snowflake", "Dashboards", "Python", "Airflow", "Data pipelines", "Excel"] },
  { lens: "adtech", items: ["Self-serve DSP", "DSP / SSP integrations", "Audience signals", "Attribution", "Tracking pixels", "CTV"] },
  { lens: "innovation", items: ["LLM agents", "RAG", "MCP", "Claude and ChatGPT", "AI prototyping", "ML and NLP"] },
  { lens: "leadership", items: ["Team leadership", "Stakeholders", "Agile delivery", "AI enablement", "Workshops", "RBAC"] },
];

export const EDUCATION = [
  { what: "SnowPro Associate: Platform Certification", where: "Snowflake", when: "2025" },
  { what: "Post-diploma Certificate, Software Development", where: "Bow Valley College", when: "2022 to 2023" },
  { what: "B.Tech, Information Technology", where: "Kurukshetra University, India", when: "2015 to 2019" },
];

/**
 * The AI work at RallyAd Media, shown in its own spotlight section. Written from what I led and built;
 * no client names, product names or numbers that aren’t mine to share.
 */
export type AiWorkKind = "sprint" | "engine" | "reporting" | "dsp-mcp" | "client-mcp";

export const AI_WORK: { kind: AiWorkKind; title: string; body: string; lenses: Lens[] }[] = [
  {
    kind: "sprint",
    title: "Company-wide AI program",
    body: "Designed and led it for ad operations, development, design and leadership, built around each team’s real work.",
    lenses: ["leadership", "innovation"],
  },
  {
    kind: "client-mcp",
    title: "An AI connector for clients",
    body: "Advertisers query their own campaign data in Claude or ChatGPT, with role-based access and human approval.",
    lenses: ["product", "data", "innovation"],
  },
  {
    kind: "engine",
    title: "AI-assisted recommendations",
    body: "Worked on AI-assisted campaign recommendations and analysis.",
    lenses: ["innovation", "adtech", "data"],
  },
  {
    kind: "reporting",
    title: "AI-built reporting",
    body: "Reports built with AI and added to the dashboard. One recurring reporting task went from 2 hours to 15 minutes.",
    lenses: ["data", "innovation", "product"],
  },
  {
    kind: "dsp-mcp",
    title: "MCP for campaign data",
    body: "Led an MCP integration that lets AI assistants work with campaign data.",
    lenses: ["adtech", "innovation", "leadership"],
  },
];
