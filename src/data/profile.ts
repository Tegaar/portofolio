import { siteIdentity } from './site';
import { contactCopy, contactLinks } from './contact';
import type { ImageMetadata } from 'astro';

interface HeroAction {
  id: 'projects' | 'cv';
  label: string;
  href: string;
}

export const heroProfile = {
  greeting: "Hello, I'm",
  name: siteIdentity.owner,
  positioning: 'Appraisal & Aspiring Financial Planning & Analyst',
  roles: [
  'Asset & Property Valuation',
  'Aspiring FP&A Professional',
  'Planning, Budgeting & Financial Analysis'
],
  introduction:
    "I'm a Management graduate with a finance focus, interested in making financial information clear and useful. My background combines financial studies with experience in property valuation.",
  description:
    `${siteIdentity.owner} — Finance Graduate & Aspiring Financial Analyst, with a background in financial studies and property valuation.`,
};

// Owner-confirmed M8B decision: keep the full portfolio on Google Drive.
// Public file access and document privacy still require manual review.
export const heroActions: readonly HeroAction[] = [
  {
    id: 'projects',
    label: 'View Full Portfolio',
    href: 'https://drive.google.com/file/d/1gJAJsraY0LaaObK691eKjT5kzB-s-oLS/view?usp=sharing',
  },
  {
    id: 'cv',
    label: contactCopy.labels.cv,
    href: contactLinks.cv.href,
  },
];

export interface PortraitAsset {
  image: ImageMetadata;
  thumbnail?: { src: string; width: number; height: number };
  alt: string;
}

export interface PortraitConfig {
  isDemo: boolean;
  images: readonly PortraitAsset[];
  initials: string;
  placeholderLabel: string;
  placeholderDescription: string;
  unavailableLabel: string;
  unavailableDescription: string;
}

interface AboutProfile {
  label: string;
  headline: { lead: string; emphasis: string };
  paragraphs: readonly [string, string];
  portrait: PortraitConfig;
}

export const aboutProfile: AboutProfile = {
  label: 'About me',
  headline: { lead: 'A finance perspective,', emphasis: 'grounded in practice.' },
  paragraphs: [
    'I graduated in 2026 with a Bachelor of Management (Finance Concentration) from UIN Syarif Hidayatullah Jakarta, earning a GPA of 3.72/4.00 and Cum Laude honors.',
    'Alongside my freelance experience in property valuation, I have worked on financial statement analysis projects involving Indonesian listed companies. I’m interested in applying that foundation to Financial Planning & Analysis, Financial Analysis, and Corporate Finance.',
  ],
  portrait: {
    // Authentic owner-supplied portraits, cropped without retouching/enlargement.
    // Sources and resolution limits: docs/image-assets.md and the asset README.
    isDemo: false,
    images: [
      {
        image: { src: '/images/about/about-photo-01.webp', width: 1400, height: 2100, format: 'webp' },
        thumbnail: { src: '/images/about/about-photo-01-480.webp', width: 480, height: 640 },
        alt: 'Tegar Ardiyansyah wearing glasses and a navy collared shirt, with his arms crossed against a neutral wall.',
      },
      {
        image: { src: '/images/about/about-photo-02.webp', width: 1400, height: 2100, format: 'webp' },
        thumbnail: { src: '/images/about/about-photo-02-480.webp', width: 480, height: 640 },
        alt: 'Tegar Ardiyansyah wearing a cap and holding a megaphone outdoors.',
      },
      {
        image: { src: '/images/about/about-photo-03.webp', width: 1400, height: 1867, format: 'webp' },
        thumbnail: { src: '/images/about/about-photo-03-480.webp', width: 480, height: 640 },
        alt: 'Tegar Ardiyansyah wearing a suit and graduation stole outdoors, holding out one end of the stole.',
      },
      {
        image: { src: '/images/about/about-photo-04.webp', width: 853, height: 1280, format: 'webp' },
        thumbnail: { src: '/images/about/about-photo-04-480.webp', width: 480, height: 640 },
        alt: 'Tegar Ardiyansyah smiling and gesturing at an outdoor event, wearing glasses and a black shirt.',
      },
    ],
    initials: siteIdentity.owner.split(/\s+/).map((part) => part[0]).join(''),
    placeholderLabel: 'Authentic portrait pending',
    placeholderDescription: `Portrait placeholder for ${siteIdentity.owner}. An authentic personal photo has not been supplied.`,
    unavailableLabel: 'Portrait unavailable',
    unavailableDescription: 'The supplied personal portrait could not be loaded.',
  },
};
