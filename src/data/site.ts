export const siteIdentity = {
  brand: 'TEGAR',
  homeTitle: 'Tegar | Personal Portfolio',
  owner: 'Tegar Ardiyansyah',
  homePath: '/',
  tagline: 'Finance · Analysis · Valuation',
} as const;

export const sectionIds = {
  home: 'home',
  about: 'about',
  education: 'education',
  experience: 'experience',
  projects: 'projects',
  skills: 'skills',
  contact: 'contact',
} as const;

export const sectionLinks = {
  projects: `${siteIdentity.homePath}#${sectionIds.projects}`,
  skills: `${siteIdentity.homePath}#${sectionIds.skills}`,
  contact: `${siteIdentity.homePath}#${sectionIds.contact}`,
} as const;

// Add section anchors only when their destination content exists.
export const navigationItems = [
  { label: 'Home', href: `${siteIdentity.homePath}#${sectionIds.home}`, sectionId: sectionIds.home },
  { label: 'About', href: `${siteIdentity.homePath}#${sectionIds.about}`, sectionId: sectionIds.about },
  { label: 'Education', href: `${siteIdentity.homePath}#${sectionIds.education}`, sectionId: sectionIds.education },
  { label: 'Experience', href: `${siteIdentity.homePath}#${sectionIds.experience}`, sectionId: sectionIds.experience },
  { label: 'Projects', href: sectionLinks.projects, sectionId: sectionIds.projects },
  { label: 'Skills', href: sectionLinks.skills, sectionId: sectionIds.skills },
  { label: 'Contact', href: sectionLinks.contact, sectionId: sectionIds.contact },
] as const;
