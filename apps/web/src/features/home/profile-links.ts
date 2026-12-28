// The site owner's authoritative profile pages, emitted as the home Person JSON-LD
// `sameAs`. Deploy-constant (no CMS read) and deliberately separate from /contact's
// `directContacts`: that list is how to reach the owner, this one is who the owner is.
export const profileLinks = [
  'https://x.com/naporin24690',
  'https://github.com/naporin0624',
  'https://zenn.dev/naporin24690',
  'https://booth2booth.com',
  'https://projectprisma.club',
  'https://www.studiognu.org',
] as const;
