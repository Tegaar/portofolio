export type DevelopmentTabId = 'skills' | 'courses' | 'certifications' | 'awards';

export interface DevelopmentImage {
  src: `/images/${string}`;
  alt: string;
  width: number;
  height: number;
  status: 'illustrative' | 'authentic';
  srcSet?: string;
}

interface LearningItem {
  id: string;
  title: string;
  image: DevelopmentImage;
  url?: `https://${string}` | `/${string}`;
}

export interface Course extends LearningItem {
  kind: 'course';
  provider?: string;
  year?: number;
}

export interface Certification extends LearningItem {
  kind: 'certification';
  issuer: string;
  description: string;
  year: number;
  recordType: 'training' | 'certification';
}

export interface Award extends LearningItem {
  kind: 'award';
  issuer: string;
  year: number;
  description: string;
}

interface ProfessionalDevelopmentContent {
  heading: string;
  description: string;
  tabsLabel: string;
  defaultTab: DevelopmentTabId;
  tabs: readonly { id: DevelopmentTabId; label: string }[];
  skills: readonly string[];
  courses: readonly Course[];
  certifications: readonly Certification[];
  awards: readonly Award[];
  illustrativeLabel: string;
  recordLabels: { training: string; certification: string };
  actionLabels: { course: string; certification: string; award: string };
}

// Owner-supplied M6A brief, 18 November 2026, plus V5 training topics/records.
// Skill labels are self-reported capabilities, without proficiency or licensing claims.
// M7A: providers/years and five course records checked against supplied certificates.
// These are redacted display copies; originals stay private in file-saya/.
function documentImage(folder: 'courses' | 'certifications' | 'awards', name: string, height: number, alt: string, width = 1440): DevelopmentImage {
  const src: DevelopmentImage['src'] = `/images/${folder}/${name}.webp`;
  return {
    src, width, height, status: 'authentic', alt,
    srcSet: `/images/${folder}/${name}-720.webp 720w, ${src} ${width}w`,
  };
}

export const professionalDevelopment: ProfessionalDevelopmentContent = {
  heading: 'Skills & Professional Development',
  description: 'Technical capabilities, professional learning, and certifications.',
  tabsLabel: 'Professional development tabs',
  defaultTab: 'skills',
  tabs: [
    { id: 'skills', label: 'Skills' },
    { id: 'courses', label: 'Courses' },
    { id: 'certifications', label: 'Certifications' },
    { id: 'awards', label: 'Awards' },
  ],
  skills: [
    'Financial Statement Analysis',
    'Financial Ratio Analysis',
    'Financial Reporting',
    'Property Valuation & Asset Analysis',
    'Microsoft Excel',
    'PivotTables',
    'XLOOKUP / VLOOKUP',
    'IF Functions',
    'Data Validation',
    'Financial Dashboards',
    'Data Management',
    'Microsoft Word',
    'Microsoft PowerPoint',
    'Google Workspace',
    'EViews',
    'SPSS',
    'Stata',
  ],
  courses: [
    {
      kind: 'course', id: 'excel-basic-intermediate', title: 'Microsoft Excel Intermediate',
      provider: 'MySkill', year: 2026,
      image: documentImage('courses', 'excel-intermediate', 810, 'MySkill Microsoft Excel Intermediate skill specialization certificate awarded to Tegar Ardiyansyah; signature and credential identifier redacted.'),
    },
    {
      kind: 'course', id: 'corporate-finance', title: 'Corporate Finance',
      provider: 'MySkill', year: 2026,
      image: documentImage('courses', 'corporate-finance', 810, 'MySkill Corporate Finance skill specialization certificate awarded to Tegar Ardiyansyah; signature and credential identifier redacted.'),
    },
    {
      kind: 'course', id: 'excel-for-accounting', title: 'Excel for Accounting',
      provider: 'YEC', year: 2026,
      image: documentImage('courses', 'excel-for-accounting', 1014, 'YEC completion certificate for Microsoft Excel untuk Laporan Keuangan Akuntansi awarded to Tegar Ardiyansyah; signature and credential identifier redacted.'),
    },
    {
      kind: 'course', id: 'cost-of-capital', title: 'Cost of Capital',
      provider: 'MySkill', year: 2026,
      image: documentImage('courses', 'cost-of-capital', 810, 'MySkill Cost of Capital course completion certificate within Corporate Finance awarded to Tegar Ardiyansyah; signature and credential identifier redacted.'),
    },
    {
      kind: 'course', id: 'analysis-of-financial-statement', title: 'Analysis of Financial Statement',
      provider: 'MySkill', year: 2026,
      image: documentImage('courses', 'analysis-of-financial-statement', 810, 'MySkill Analysis of Financial Statement course completion certificate within Corporate Finance awarded to Tegar Ardiyansyah; signature and credential identifier redacted.'),
    },
  ],
  certifications: [
    {
      kind: 'certification', id: 'mappi-pdp-1', title: 'Pendidikan Dasar Penilaian 1 (PDP 1)',
      issuer: 'MAPPI', year: 2025, recordType: 'training',
      description: 'Basic property valuation education and training.',
      image: documentImage('certifications', 'mappi-pdp1', 1030, 'MAPPI Pendidikan Dasar Penilaian 1 Properti completion certificate for Tegar Ardiyansyah; identifiers, QR code and signatures redacted. This training certificate is not a professional license.'),
    },
    {
      kind: 'certification', id: 'afsi-sharia-fintech-basic', title: 'Sharia Fintech Basic',
      issuer: 'AFSI', year: 2025, recordType: 'training',
      description: 'Basic Islamic financial technology training.',
      image: documentImage('certifications', 'afsi-fintech', 1019, 'AFSI Sharia Fintech Competency Certification at Basic Level awarded to Tegar Ardiyansyah; credential identifier and signature redacted.'),
    },
  ],
  // M7B: actual documents inspected. KSE is RISTEK service recognition, not scholarship evidence.
  awards: [
    {
      kind: 'award', id: 'cum-laude-graduate', title: 'Cum Laude Graduate',
      issuer: 'UIN Syarif Hidayatullah Jakarta', year: 2026,
      description: 'Graduation confirmation letter; not an award certificate.',
      image: documentImage('awards', 'cum-laude-graduate', 1900, 'Graduation confirmation letter for Tegar Ardiyansyah, recording Cum Laude honors in 2026; personal identifiers, birth details and signature redacted.', 1343),
    },
    {
      kind: 'award', id: 'kse-ristek-recognition', title: 'KSE Research & Technology Recognition',
      issuer: 'Paguyuban KSE UIN Jakarta', year: 2025,
      description: 'Research & Technology Department Staff (RISTEK), 2024/2025.',
      image: documentImage('awards', 'kse-recognition', 1019, 'Certificate recognizing Tegar Ardiyansyah as RISTEK department staff in Paguyuban KSE UIN Jakarta for 2024/2025; certificate number and signatures redacted.'),
    },
    {
      kind: 'award', id: 'west-java-law-human-rights', title: 'West Java Law & Human Rights Ambassador',
      issuer: 'West Java Provincial Education Office', year: 2020,
      description: 'Recognition for 2020; document issued in 2021.',
      image: documentImage('awards', 'west-java-human-rights', 1018, 'West Java Provincial Education Office recognition of Tegar Ardiyansyah as a Law and Human Rights Ambassador for 2020, issued in August 2021; document identifier and signature region redacted.'),
    },
  ],
  illustrativeLabel: 'Illustrative cover',
  recordLabels: { training: 'Training', certification: 'Certification' },
  actionLabels: { course: 'View Course', certification: 'View Certificate', award: 'View Recognition' },
};
