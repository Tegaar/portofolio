export interface ProjectPreview {
  src: `/images/${string}`;
  alt: string;
  width: number;
  height: number;
  status: 'illustrative-cover' | 'authentic-screenshot' | 'owner-design' | 'layout-placeholder';
}

interface WorkContent {
  title: string;
  period: string;
  projectType: string;
  description: string;
  scope: readonly string[];
}

export interface ProjectFinding {
  title: string;
  description: string;
  status: 'placeholder' | 'verified';
}

export interface FinancialProject extends WorkContent {
  kind: 'financial-project';
  slug: 'garudafood' | 'estika-tata-tiara';
  company: string;
  analysisTitle: string;
  route: `/projects/${FinancialProject['slug']}`;
  tags: readonly string[];
  preview: ProjectPreview;
  detailPreview: ProjectPreview;
  // Null means no approved public file destination; never render a fake action.
  fileUrl: WorkLink['href'] | null;
}

export interface ResearchProject extends WorkContent {
  kind: 'research';
  slug: 'firm-value-esg';
  route: '/research/firm-value-esg';
  coverage: string;
  topic: string;
  preview?: ProjectPreview;
}

export type WorkOverview = FinancialProject | ResearchProject;

interface SelectedWorkContent {
  heading: string;
  projects: readonly [FinancialProject, FinancialProject];
  research: ResearchProject;
}

// Scope and periods supplied/approved by the owner in the M5A brief.
// M8C findings live in case-studies.ts; public full-project URLs remain unavailable.
// Local image replacement: docs/image-assets.md.
// The 300px originals cannot support a genuinely higher-resolution detail image.
// Reuse one lossless derivative per project instead of duplicating/upscaling it.
const authenticProjectPreviews: Record<FinancialProject['slug'], ProjectPreview> = {
  garudafood: {
    status: 'authentic-screenshot', src: '/images/projects/garudafood-cover.webp',
    alt: 'Owner-supplied Excel financial analysis worksheet for PT Garudafood Putra Putri Jaya Tbk, showing tables and charts.',
    width: 300, height: 300,
  },
  'estika-tata-tiara': {
    status: 'authentic-screenshot', src: '/images/projects/estika-cover.webp',
    alt: 'Owner-supplied Excel financial analysis worksheet for PT Estika Tata Tiara Tbk, showing financial charts and supporting tables.',
    width: 300, height: 300,
  },
};

export const selectedWork: SelectedWorkContent = {
  heading: 'Selected Financial Work',
  projects: [
    {
      kind: 'financial-project',
      slug: 'garudafood',
      title: 'Financial Statement Analysis — PT Garudafood Putra Putri Jaya Tbk',
      company: 'PT Garudafood Putra Putri Jaya Tbk',
      analysisTitle: 'Financial Statement Analysis',
      period: '2018–2025',
      projectType: 'Historical Financial Performance Analysis',
      description: 'A historical review of growth, profitability, and financial ratios, connecting working capital and cash conversion with cash flow, capital expenditure, and financial performance.',
      tags: ['Financial Analysis', 'Financial Ratios', 'Cash Flow'],
      route: '/projects/garudafood',
      fileUrl: null,
      detailPreview: authenticProjectPreviews.garudafood,
      preview: authenticProjectPreviews.garudafood,
      scope: [
        'Historical financial statement analysis, 2018–2025.',
        'Revenue growth and profitability trends.',
        'Profitability, liquidity, leverage, efficiency, and cash flow ratios.',
        'Working capital review and Cash Conversion Cycle framework (cycle calculation incomplete).',
        'Cash flow, capital expenditure, and Free Cash Flow analysis.',
        'Excel-based financial performance visualization.',
      ],
    },
    {
      kind: 'financial-project',
      slug: 'estika-tata-tiara',
      title: 'Financial Statement Analysis — PT Estika Tata Tiara Tbk',
      company: 'PT Estika Tata Tiara Tbk',
      analysisTitle: 'Financial Statement Analysis',
      period: '2016–2025',
      projectType: 'Historical Financial Performance and Pre-/Post-IPO Comparison',
      description: 'A pre-IPO and post-IPO comparison of financial statements, revenue, profitability, margins, and capital structure, supported by Excel-based reporting and visualization.',
      tags: ['Financial Statements', 'Profitability', 'Financial Trends'],
      route: '/projects/estika-tata-tiara',
      fileUrl: null,
      detailPreview: authenticProjectPreviews['estika-tata-tiara'],
      preview: authenticProjectPreviews['estika-tata-tiara'],
      scope: [
        'Historical financial performance and financial statement analysis, 2016–2025.',
        'Comparative analysis of pre-IPO and post-IPO performance.',
        'Revenue and profitability trends.',
        'Margin analysis, capital structure, and financial performance indicators.',
        'Excel-based reporting, visualization, and key insights.',
      ],
    },
  ],
  research: {
    kind: 'research',
    slug: 'firm-value-esg',
    title: 'Undergraduate Thesis — Firm Value & ESG',
    projectType: 'Undergraduate Thesis',
    period: '2021–2024',
    coverage: 'Indonesian listed companies',
    topic: 'The Effect of Debt-to-Equity Ratio, Capital Expenditure, Profitability, and ESG Score on Firm Value',
    description: 'Research on how debt to equity ratio, capital expenditure, profitability, and ESG score relate to firm value in Indonesian listed companies.',
    route: '/research/firm-value-esg',
    preview: {
      src: '/images/research/research-preview.webp', width: 300, height: 300,
      status: 'authentic-screenshot',
      alt: 'Owner-supplied panel-regression output excerpt from the undergraduate thesis; not a journal publication.',
    },
    scope: [
      'Firm value as the outcome examined.',
      'Debt to Equity Ratio (DER), capital expenditure, profitability (ROA), and ESG score as explanatory variables.',
      'Indonesian listed companies during 2021–2024.',
    ],
  },
};

export interface WorkLink {
  href: `/${string}` | `https://${string}`;
  label?: string;
  verification?: { status: 'reachable' | 'owner-supplied'; checkedAt?: string };
}

export interface PublicationMetadata {
  originalTitle?: string;
  journalName?: string;
  publisher?: string;
  publishedAt?: string;
  // Populate only after accreditation is verified against its official source.
  accreditation?: { label: string; sourceUrl: `https://${string}` };
  doiUrl?: `https://doi.org/${string}`;
  officialUrl?: `https://${string}`;
}

interface OtherWorkContent {
  id: string;
  title: string;
  category?: string;
  description: string;
  preview: ProjectPreview;
  gallery?: readonly ProjectPreview[];
  supportingLinks?: readonly WorkLink[];
  videoId?: string;
  verification?: { content: 'owner-supplied' | 'publication-verified'; checkedAt: string };
}

export type OtherWorkItem = OtherWorkContent & (
  | { kind: 'placeholder'; status: 'placeholder'; link?: never; publication?: never }
  | { kind: 'project'; status: 'verified'; link?: WorkLink; publication?: never }
  | { kind: 'publication'; status: 'verified'; link?: WorkLink; publication: PublicationMetadata }
);

export function getOtherWorkLink(entry: OtherWorkItem): WorkLink | undefined {
  if (entry.status === 'placeholder') return undefined;
  if (entry.link) return entry.link;
  if (entry.kind === 'publication') {
    const href = entry.publication.officialUrl ?? entry.publication.doiUrl;
    if (href) return { href, label: 'Read Publication' };
  }
  return undefined;
}

// M7B: owner-approved records and authentic local screenshots. Reachability is
// tracked separately from content provenance. Editor/permission-unknown Drive
// references remain in private file-saya/M7B-reference-notes.md, never in HTML.
export const otherProjects = {
  heading: 'Other Projects',
  description: 'Additional work, academic publications, and professional projects.',
  route: '/projects/other',
  actionLabel: 'Explore Projects',
  items: [
    {
      id: 'bitcoin-islamic-perspectives', kind: 'publication', status: 'verified',
      title: 'Bitcoin as a Medium of Exchange: Islamic Perspectives',
      category: 'Academic Publication',
      description: 'Co-authored a qualitative study examining the use of Bitcoin as a medium of exchange in Indonesia, focusing on Islamic economic perspectives, regulatory considerations, and differing scholarly views.',
      verification: { content: 'publication-verified', checkedAt: '2026-11-27' },
      publication: {
        originalTitle: 'Analisis Penggunaan Bitcoin sebagai Alat Tukar di Indonesia Menurut Pendapat Tokoh Islam',
        journalName: 'Sosio e-Kons', publishedAt: '2024',
        officialUrl: 'https://journal.lppmunindra.ac.id/index.php/sosio_ekons/article/view/21707',
        doiUrl: 'https://doi.org/10.30998/sosioekons.v16i1.21707',
        // No claim about present or historical SINTA accreditation.
      },
      link: {
        href: 'https://journal.lppmunindra.ac.id/index.php/sosio_ekons/article/view/21707',
        label: 'Read Publication', verification: { status: 'reachable', checkedAt: '2026-11-27' },
      },
      preview: {
        status: 'authentic-screenshot', src: '/images/other-projects/bitcoin-publication.webp',
        alt: 'Title and author header from the actual 2024 Sosio e-Kons article on Bitcoin as a medium of exchange, co-authored by Tegar Ardiyansyah.',
        width: 1005, height: 370,
      },
    },
    {
      id: 'karblox-banova', kind: 'project', status: 'verified',
      title: 'Karblox × BANOVA', category: 'Business Model Development · Ecopreneurship',
      description: 'Contributed to refining a sustainability-oriented business proposal through business model development, concept improvement, and preparation of a Business Model Canvas as part of an ecopreneurship project.',
      verification: { content: 'owner-supplied', checkedAt: '2026-11-27' },
      preview: {
        status: 'authentic-screenshot', src: '/images/other-projects/karblox-banova.webp',
        alt: 'Owner-supplied Karblox and BANOVA project collage, including a Business Model Canvas and planning material.',
        width: 582, height: 185,
      },
    },
    {
      id: 'fintech-podcast', kind: 'project', status: 'verified',
      title: 'Financial Technology Podcast', category: 'Fintech · Podcast Production',
      description: 'Coordinated a collaborative podcast project discussing financial technology and digital financial transformation in Indonesia, including content planning, production coordination, and team collaboration.',
      verification: { content: 'owner-supplied', checkedAt: '2026-11-27' },
      videoId: 'fvbErOrfH_4',
      link: { href: 'https://www.youtube.com/watch?v=fvbErOrfH_4', label: 'Watch Full Video', verification: { status: 'reachable', checkedAt: '2026-11-27' } },
      supportingLinks: [{ href: 'https://www.instagram.com/p/DJ6Sjw5TTH2/?img_index=3', label: 'Production post', verification: { status: 'owner-supplied' } }],
      preview: {
        status: 'owner-design', src: '/images/other-projects/fintech-podcast.webp',
        alt: 'Authentic FINVEST podcast thumbnail showing the five participants and the title Saatnya Gen Z Pegang Kendali Finansial.',
        width: 480, height: 360,
      },
    },
    {
      id: 'smartsphere', kind: 'project', status: 'verified',
      title: 'SmartSphere', category: 'IoT Business Innovation',
      description: 'Participated in developing an Internet of Things–based business proposal, covering product concepts, business planning, SWOT analysis, and project presentation.',
      verification: { content: 'owner-supplied', checkedAt: '2026-11-27' },
      link: { href: 'https://www.instagram.com/smartsphere1_/', label: 'View on Instagram', verification: { status: 'owner-supplied' } },
      preview: {
        status: 'authentic-screenshot', src: '/images/other-projects/smartsphere.webp',
        alt: 'Owner-supplied SmartSphere presentation collage with its smart-solutions concept and project overview.',
        width: 438, height: 152,
      },
    },
    {
      id: 'tembello', kind: 'project', status: 'verified',
      title: 'Tembello — Entrepreneurship Project', category: 'Entrepreneurship & Business Operations',
      description: 'Developed a student entrepreneurship project with a small team, supporting product planning, raw-material purchasing, operational preparation, and marketing activities.',
      verification: { content: 'owner-supplied', checkedAt: '2026-11-27' },
      link: { href: 'https://www.instagram.com/tembello_/', label: 'View on Instagram', verification: { status: 'owner-supplied' } },
      preview: {
        status: 'authentic-screenshot', src: '/images/other-projects/tembello.webp',
        alt: 'Owner-supplied Tembello food and entrepreneurship documentation collage; a private telephone number is redacted.',
        width: 418, height: 163,
      },
    },
    {
      id: 'personal-website-projects', kind: 'project', status: 'verified',
      title: 'Personal Website Projects', category: 'Web Development · Personal Projects',
      description: 'Created several personal website experiments and landing pages using HTML, CSS, and JavaScript, exploring basic front-end development and web presentation.',
      verification: { content: 'owner-supplied', checkedAt: '2026-11-27' },
      link: { href: 'https://github.com/Tegaar', label: 'View GitHub', verification: { status: 'reachable', checkedAt: '2026-11-27' } },
      preview: {
        status: 'authentic-screenshot', src: '/images/other-projects/personal-website-projects.webp',
        alt: 'Owner-supplied screenshot of the Tegaar GitHub profile and personal website repositories.',
        width: 416, height: 175,
      },
    },
  ] satisfies readonly OtherWorkItem[],
} as const;
