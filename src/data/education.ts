import type { ImageMetadata } from 'astro';
import graduationPhoto from '../assets/images/education/education-photo.webp';

interface AcademicHighlight {
  id: 'scholarship' | 'research' | 'studies';
  title: string;
  description: string;
}

interface EducationContent {
  label: string;
  university: string;
  degree: string;
  concentration: string;
  details: readonly { label: string; value: string }[];
  photo: {
    image: ImageMetadata;
    isDemo: boolean;
    alt: string;
    sourceFile: string;
    modifications: string;
  };
  highlights: readonly [AcademicHighlight, AcademicHighlight, AcademicHighlight];
}

// Owner-approved M4B facts. This is the source for Education's public copy.
export const education: EducationContent = {
  label: 'Education',
  university: 'UIN Syarif Hidayatullah Jakarta',
  degree: 'Bachelor of Management',
  concentration: 'Management Finance Concentration',
  details: [
    { label: 'Period', value: '2022–2026' },
    { label: 'GPA', value: '3.72/4.00' },
    { label: 'Distinction', value: 'Cum Laude' },
  ],
  photo: {
    image: graduationPhoto,
    // Owner supplied; photographer is not identified. Historical campus-image
    // licensing remains with the archived asset, not this graduation photograph.
    isDemo: false,
    alt: 'Tegar Ardiyansyah in graduation robes holding a UIN Syarif Hidayatullah Jakarta diploma folder beside an academic official.',
    sourceFile: 'file-saya/education.jpg',
    modifications: 'Top-aligned 16:10 crop preserving both faces and the diploma folder; resized to 1600 × 1000 WebP with metadata removed.',
  },
  highlights: [
    {
      id: 'scholarship',
      title: 'KSE Scholarship',
      description: 'Awardee of the Karya Salemba Empat (KSE) Scholarship.',
    },
    {
      id: 'research',
      title: 'Undergraduate Research',
      description: 'Research on the relationship between Debt to Equity Ratio, Capital Expenditure, Profitability, ESG Score, and Firm Value among Indonesian listed companies during 2021–2024.',
    },
    {
      id: 'studies',
      title: 'Relevant Studies',
      description: 'Financial Management, Advanced Financial Management, Business Budgeting, Management Accounting, and Business Statistics.',
    },
  ],
};
