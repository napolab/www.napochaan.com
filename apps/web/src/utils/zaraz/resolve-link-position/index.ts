// `link_position` sent with internal_link_click: a coarse, GA4-friendly grouping of the
// `data-link-location` regions that really exist on blog posts and the site shell.
// Regions without a mapping (home sections, lists, breadcrumbs, …) get no position.
export type LinkPosition = 'body' | 'related' | 'cta' | 'prev_next' | 'header' | 'footer';

const POSITIONS: Record<string, LinkPosition> = {
  article_body: 'body',
  related: 'related',
  'related-blog': 'related',
  contact_cta: 'cta',
  about_cta: 'cta',
  works_index_cta: 'cta',
  booking_cta: 'cta',
  adjacent_nav: 'prev_next',
  header: 'header',
  footer: 'footer',
};

export const resolveLinkPosition = (linkLocation: string): LinkPosition | undefined => (Object.hasOwn(POSITIONS, linkLocation) ? POSITIONS[linkLocation] : undefined);
