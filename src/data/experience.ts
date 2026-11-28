type YearMonth = `${number}-${'01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10' | '11' | '12'}`;

type ExperiencePeriod = { start: YearMonth; end: YearMonth } | { years: `${number}/${number}` } | null;

export interface ExperienceAffiliation {
  id: string;
  organization: string;
  period?: ExperiencePeriod;
}

interface ExperienceEntryContent {
  id: string;
  title: string;
  titleKind: 'role' | 'involvement';
  arrangement?: string;
  unit?: string;
  contributions?: readonly string[];
}

export type ExperienceRole = ExperienceEntryContent & {
  organization: string;
  titleLabel?: string;
  period?: ExperiencePeriod;
};

// Standalone roles render confirmed month ranges or year-only terms; unknown periods stay hidden.
// Grouped supporting roles retain facts internally and render titles only.
export type ExperienceEntry = (
  | (ExperienceRole & { affiliations?: never; roles?: never })
  | (ExperienceEntryContent & { organization?: never; period?: never; affiliations: readonly [ExperienceAffiliation, ExperienceAffiliation, ...ExperienceAffiliation[]]; roles?: never })
  | { id: string; title: string; titleKind: 'group'; roles: readonly ExperienceRole[]; organization?: never; period?: never; affiliations?: never }
);

export interface ExperienceTimeline {
  id: 'professional' | 'leadership';
  heading: string;
  entries: readonly ExperienceEntry[];
}

interface ExperienceContent {
  heading: string;
  timelines: readonly [ExperienceTimeline, ExperienceTimeline];
}

// Public copy is grounded in the owner's verified M4C brief, 18 November 2026.
// No client identities, appraisal files, or licensed market exports are included.
export const experience: ExperienceContent = {
  heading: 'Experience & Involvement.',
  timelines: [
    {
      id: 'professional',
      heading: 'Professional Experience',
      entries: [
        {
          id: 'property-valuation',
          title: 'Property & Asset Valuation (Appraisal)',
          titleKind: 'role',
          arrangement: 'Freelance / Assignment-Based',
          organization: 'KJPP Martono & Rekan · KJPP MIA & Rekan · KJPP Johny Fareel · KJPP Damianus Ambur & Rekan',
          period: { start: '2023-09', end: '2026-08' },
          contributions: [
            'Supported freelance, assignment-based property valuations involving land, buildings, commercial properties, and other asset types.',
            'Conducted site inspections and measurements, verified supporting documents, and collected and analyzed comparable property market data.',
            'Assisted with valuation adjustments, analysis, and report preparation. Experience spans more than 70 assignments covering more than 120 property objects.',
          ],
        },
        {
          id: 'academic-administration',
          title: 'Administrative Assistant',
          titleKind: 'role',
          organization: 'UIN Syarif Hidayatullah Jakarta',
          unit: 'PIAUD / University Academic Administration',
          period: { start: '2024-12', end: '2025-07' },
          contributions: [
            'Organized academic and administrative documentation, including accreditation-related records and reporting.',
            'Supported data management, institutional documentation, routine administration, and administrative coordination.',
          ],
        },
      ],
    },
    {
      id: 'leadership',
      heading: 'Leadership & Organizations',
      entries: [
        {
          id: 'kse-involvement',
          // Supported by the KSE RISTEK recognition document used in Awards.
          // The document confirms the 2024/2025 term, not specific months.
          title: 'Research & Technology Department Staff',
          titleKind: 'role',
          organization: 'Karya Salemba Empat (KSE) — UIN Jakarta',
          period: { years: '2024/2025' },
          contributions: [
            'Participated in research and technology-related initiatives.',
            'Helped coordinate student activities, including TFI Camp.',
            'Contributed to student development programs and financial literacy initiatives.',
          ],
        },
        {
          id: 'kse-recruitment',
          title: 'Recruitment Administrator & Coordinator',
          titleKind: 'role',
          organization: 'Karya Salemba Empat (KSE) — UIN Jakarta',
          // Open recruitment (Oprec KSE). Dates remain for the owner to complete.
          period: null,
        },
        {
          id: 'financial-literacy',
          title: 'Financial Literacy Coordinator',
          titleKind: 'role',
          // Edit each activity's period independently when its dates are confirmed.
          affiliations: [
            {
              id: 'financial-literacy-aladin',
              organization: 'Bank Aladin × KSE × UIN Jakarta',
              period: null,
            },
            {
              id: 'financial-literacy-bnp-paribas',
              organization: 'Bank BNP Paribas × KSE × SDN Cinangka 02',
              period: null,
            },
          ],
        },
        {
          id: 'other-organizational-roles',
          title: 'Other Organizational Roles',
          titleKind: 'group',
          roles: [
            {
              id: 'mubes-logistics',
              title: 'General Assembly Logistics Support',
              titleKind: 'involvement',
              // Mubes organizer confirmed by the owner as KSE UIN Jakarta.
              organization: 'Karya Salemba Empat (KSE) — UIN Jakarta',
              titleLabel: 'General Assembly Logistics',
              // Replace null with verified { start: 'YYYY-MM', end: 'YYYY-MM' } months.
              period: null,
            },
            {
              id: 'kramik-logistics',
              title: 'Logistics Coordinator',
              titleKind: 'role',
              organization: 'KRAMIK — Faculty of Economics and Business, UIN Jakarta',
              period: { start: '2024-05', end: '2024-10' },
              contributions: [
                'Coordinated logistics and operational needs for student events.',
                'Supported activity preparation, materials, and execution with organizational teams across several events.',
              ],
            },
            {
              id: 'novo-gathering',
              title: 'Gathering Committee Member',
              titleLabel: 'Gathering Committee',
              titleKind: 'involvement',
              organization: 'Novoclub',
              period: null,
            },
          ],
        },
      ],
    },
  ],
};
