export interface ContactDetails {
  email: string | null;
  /** International format, including + and country code; no spaces. */
  whatsapp: string | null;
  linkedin: `https://${string}` | null;
  github: `https://${string}` | null;
  cv: `https://${string}` | `/${string}` | null;
}

// Owner-configured destinations; public access, account ownership and document
// privacy remain manual release checks. Edit the CV only here: Hero and Contact
// both consume contactLinks.cv.
export const contactDetails: ContactDetails = {
  email: 'tegar.inbox@gmail.com',
  whatsapp: '+6287811809343',
  linkedin: 'https://www.linkedin.com/in/tegara/',
  github: 'https://github.com/tegaar',
  cv: 'https://drive.google.com/file/d/1kzyu_5AXneFWplSjQJjny7kzrHJGGSzp/view?usp=sharing',
};

export const contactCopy = {
  eyebrow: 'Have something in mind?',
  heading: "Let's Connect.",
  description: 'Open to conversations and opportunities in finance, analysis, and valuation.',
  labels: { email: 'Email Me', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', github: 'GitHub', cv: 'View CV' },
} as const;

function httpsUrl(value: string | null, hosts?: readonly string[]) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      (!hosts || hosts.includes(url.hostname)) && url.pathname !== '/'
      ? url.href : null;
  } catch { return null; }
}

export function resolveContactLinks(details: ContactDetails) {
  const link = (href: string | null) => ({
    href: href ?? '/',
    external: Boolean(href?.startsWith('https://')),
    isPlaceholder: href === null,
  });
  const email = details.email?.trim();
  const whatsapp = details.whatsapp?.trim();
  // Encode the address so punctuation can never inject mail headers.
  const emailUrl = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? `mailto:${encodeURIComponent(email).replace(/%40/g, '@')}` : null;
  const whatsappUrl = whatsapp && /^\+[1-9]\d{7,14}$/.test(whatsapp)
    ? `https://wa.me/${whatsapp.slice(1)}` : null;
  const cv = details.cv;
  const cvUrl = cv && /^\/(?!\/)[^\\\s]*$/.test(cv) && cv !== '/'
    ? cv : httpsUrl(cv);
  return {
    email: link(emailUrl),
    whatsapp: link(whatsappUrl),
    linkedin: link(httpsUrl(details.linkedin, ['linkedin.com', 'www.linkedin.com'])),
    github: link(httpsUrl(details.github, ['github.com', 'www.github.com'])),
    cv: link(cvUrl),
  };
}

export const contactLinks = resolveContactLinks(contactDetails);
