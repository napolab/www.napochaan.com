import { homeAbout } from '../../../features/home/about-sample';
import { profileLinks } from '../../../features/home/profile-links';

// schema.org JSON-LD for the pages that describe an entity: the home page (WebSite +
// the site owner Person) and the detail pages (BlogPosting / CreativeWork). Pages pass
// a `StructuredDataInput` descriptor with their metadata; `buildMetadata` resolves it
// against the page's already-resolved canonical URL, description and OG image, so the
// JSON-LD never builds a second URL path. Person data is deploy-constant (no CMS read).

export type StructuredDataInput =
  | { type: 'home' }
  | { type: 'blogPosting'; headline: string; datePublished: string; dateModified?: string }
  | { type: 'creativeWork'; name: string; dateCreated?: string; dateModified?: string };

// One breadcrumb step; `path` is root-relative (or absolute) and resolved by the caller.
export type BreadcrumbItem = { name: string; url: string };

// The resolved page facts the descriptor is combined with (all absolute URLs).
export type StructuredDataPage = {
  origin: string;
  url: string;
  description: string;
  image: string | undefined;
};

const CONTEXT = 'https://schema.org';
const SITE_NAME = 'napochaan';
const LANGUAGE = 'ja';

type PersonRef = { '@type': 'Person'; name: string; url: string };

type WebSiteNode = {
  '@type': 'WebSite';
  '@id': string;
  url: string;
  name: string;
  description: string;
  inLanguage: string;
  publisher: { '@id': string };
};

type PersonNode = PersonRef & {
  '@id': string;
  description: string;
  jobTitle: string;
  knowsAbout: readonly string[];
  image: string;
  sameAs: readonly string[];
};

type HomeGraph = { '@context': string; '@graph': [WebSiteNode, PersonNode] };

type BlogPostingNode = {
  '@context': string;
  '@type': 'BlogPosting';
  headline: string;
  description: string;
  datePublished: string;
  dateModified?: string;
  inLanguage: string;
  url: string;
  mainEntityOfPage: string;
  image?: string;
  author: PersonRef;
};

type CreativeWorkNode = {
  '@context': string;
  '@type': 'CreativeWork';
  name: string;
  description: string;
  dateCreated?: string;
  dateModified?: string;
  inLanguage: string;
  url: string;
  mainEntityOfPage: string;
  image?: string;
  author: PersonRef;
};

type BreadcrumbListNode = {
  '@context': string;
  '@type': 'BreadcrumbList';
  itemListElement: { '@type': 'ListItem'; position: number; name: string; item: string }[];
};

export type JSONLD = HomeGraph | BlogPostingNode | CreativeWorkNode | BreadcrumbListNode;

const personID = (origin: string): string => `${origin}/#person`;

const author = (origin: string): PersonRef => ({ '@type': 'Person', name: SITE_NAME, url: origin });

const buildHome = (page: StructuredDataPage): HomeGraph => ({
  '@context': CONTEXT,
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${page.origin}/#website`,
      url: page.url,
      name: SITE_NAME,
      description: page.description,
      inLanguage: LANGUAGE,
      publisher: { '@id': personID(page.origin) },
    },
    {
      ...author(page.origin),
      '@id': personID(page.origin),
      description: `${homeAbout.now}。${homeAbout.likes}`,
      jobTitle: homeAbout.now,
      knowsAbout: homeAbout.skills,
      image: `${page.origin}/icon.png`,
      sameAs: profileLinks,
    },
  ],
});

const optionalModified = (dateModified: string | undefined): { dateModified?: string } => (dateModified === undefined ? {} : { dateModified });

const optionalImage = (image: string | undefined): { image?: string } => (image === undefined ? {} : { image });

const buildBlogPosting = (input: Extract<StructuredDataInput, { type: 'blogPosting' }>, page: StructuredDataPage): BlogPostingNode => ({
  '@context': CONTEXT,
  '@type': 'BlogPosting',
  headline: input.headline,
  description: page.description,
  datePublished: input.datePublished,
  ...optionalModified(input.dateModified),
  inLanguage: LANGUAGE,
  url: page.url,
  mainEntityOfPage: page.url,
  ...optionalImage(page.image),
  author: author(page.origin),
});

const buildCreativeWork = (input: Extract<StructuredDataInput, { type: 'creativeWork' }>, page: StructuredDataPage): CreativeWorkNode => ({
  '@context': CONTEXT,
  '@type': 'CreativeWork',
  name: input.name,
  description: page.description,
  ...(input.dateCreated === undefined ? {} : { dateCreated: input.dateCreated }),
  ...optionalModified(input.dateModified),
  inLanguage: LANGUAGE,
  url: page.url,
  mainEntityOfPage: page.url,
  ...optionalImage(page.image),
  author: author(page.origin),
});

export const buildJSONLD = (input: StructuredDataInput, page: StructuredDataPage): JSONLD => {
  switch (input.type) {
    case 'home':
      return buildHome(page);
    case 'blogPosting':
      return buildBlogPosting(input, page);
    case 'creativeWork':
      return buildCreativeWork(input, page);
  }
};

export const buildBreadcrumbJSONLD = (items: readonly BreadcrumbItem[]): JSONLD => ({
  '@context': CONTEXT,
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url })),
});

// JSON for a `<script type="application/ld+json">` body: `<` is escaped so a CMS
// string like `</script>` cannot end the element (JSON.parse still reads it back).
export const serializeJSONLD = (value: JSONLD): string => JSON.stringify(value).replace(/</g, '\\u003c');
