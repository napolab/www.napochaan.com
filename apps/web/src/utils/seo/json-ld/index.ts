import { homeCopyDefaults } from '../../../features/home/home-copy-defaults';
import { profileLinks } from '../../../features/home/profile-links';

// schema.org JSON-LD for the pages that describe an entity: the home page (WebSite +
// the site owner Person) and the detail pages (BlogPosting / CreativeWork). Pages pass
// a `StructuredDataInput` descriptor with their metadata; `buildMetadata` resolves it
// against the page's already-resolved canonical URL, description and OG image, so the
// JSON-LD never builds a second URL path. Person data is deploy-constant (no CMS read).

export type StructuredDataInput =
  | { type: 'home' }
  | { type: 'profilePage'; name: string }
  | { type: 'blogPosting'; headline: string; datePublished: string; dateModified?: string }
  | { type: 'creativeWork'; name: string; dateCreated?: string; dateModified?: string }
  | { type: 'collectionPage'; name: string; items?: readonly CollectionItem[] };

// One listed entry of a collection page; `path` is root-relative and resolved against the origin.
export type CollectionItem = { name: string; path: string };

// Longest ItemList emitted (the biggest archive page is 50 works).
export const COLLECTION_ITEM_LIMIT = 50;

// One uploaded video of a detail page, already defaulted by buildMetadata (name /
// description / uploadDate fall back to the page's own). `url` may be root-relative.
export type VideoInput = { url: string; name: string; description: string; uploadDate: string };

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

type PersonRef = { '@type': 'Person'; '@id': string; name: string; url: string };
type IDRef = { '@id': string };

// Skills the site owner lists beyond the home page's skill chips.
const EXTRA_KNOWS_ABOUT = ['DJ', 'VJ', 'グラフィックデザイン', 'VRChat', 'Web 開発', 'Electron', 'Astro'] as const;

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
  alternateName: readonly string[];
  description: string;
  jobTitle: string;
  knowsAbout: readonly string[];
  image: string;
  sameAs: readonly string[];
};

type ProfilePageNode = {
  '@context': string;
  '@type': 'ProfilePage';
  name: string;
  description: string;
  url: string;
  inLanguage: string;
  isPartOf: IDRef;
  mainEntity: PersonNode;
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
  publisher: IDRef;
  isPartOf: IDRef;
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
  publisher: IDRef;
  isPartOf: IDRef;
};

type CollectionPageNode = {
  '@context': string;
  '@type': 'CollectionPage';
  name: string;
  description: string;
  url: string;
  inLanguage: string;
  isPartOf: IDRef;
  mainEntity?: {
    '@type': 'ItemList';
    itemListElement: { '@type': 'ListItem'; position: number; url: string; name: string }[];
  };
};

type BreadcrumbListNode = {
  '@context': string;
  '@type': 'BreadcrumbList';
  itemListElement: { '@type': 'ListItem'; position: number; name: string; item: string }[];
};

type VideoObjectNode = {
  '@context': string;
  '@type': 'VideoObject';
  name: string;
  description: string;
  thumbnailUrl: string;
  uploadDate: string;
  contentUrl: string;
  inLanguage: string;
  publisher: IDRef;
  isPartOf: IDRef;
};

export type JSONLD = VideoObjectNode | HomeGraph | ProfilePageNode | BlogPostingNode | CreativeWorkNode | CollectionPageNode | BreadcrumbListNode;

const personID = (origin: string): string => `${origin}/#person`;

const websiteID = (origin: string): string => `${origin}/#website`;

const author = (origin: string): PersonRef => ({ '@type': 'Person', '@id': personID(origin), name: SITE_NAME, url: origin });

// Other spellings the owner goes by, so engines merge them into the one entity.
const ALTERNATE_NAMES = ['naporitan', 'naporin'] as const;

const unique = (values: readonly string[]): string[] => [...new Set(values)];

// The site owner entity, shared by the home graph and the /about ProfilePage so both
// emit the same `#person` node.
const buildPerson = (page: StructuredDataPage): PersonNode => ({
  ...author(page.origin),
  alternateName: ALTERNATE_NAMES,
  description: `${homeCopyDefaults.now}。${homeCopyDefaults.likes}`,
  jobTitle: homeCopyDefaults.now,
  knowsAbout: unique([...homeCopyDefaults.skills, ...EXTRA_KNOWS_ABOUT]),
  image: `${page.origin}/icon.png`,
  sameAs: profileLinks,
});

const buildProfilePage = (input: Extract<StructuredDataInput, { type: 'profilePage' }>, page: StructuredDataPage): ProfilePageNode => ({
  '@context': CONTEXT,
  '@type': 'ProfilePage',
  name: input.name,
  description: page.description,
  url: page.url,
  inLanguage: LANGUAGE,
  isPartOf: { '@id': websiteID(page.origin) },
  mainEntity: buildPerson(page),
});

const buildHome = (page: StructuredDataPage): HomeGraph => ({
  '@context': CONTEXT,
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': websiteID(page.origin),
      url: page.url,
      name: SITE_NAME,
      description: page.description,
      inLanguage: LANGUAGE,
      publisher: { '@id': personID(page.origin) },
    },
    buildPerson(page),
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
  publisher: { '@id': personID(page.origin) },
  isPartOf: { '@id': websiteID(page.origin) },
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
  publisher: { '@id': personID(page.origin) },
  isPartOf: { '@id': websiteID(page.origin) },
});

const buildCollectionPage = (input: Extract<StructuredDataInput, { type: 'collectionPage' }>, page: StructuredDataPage): CollectionPageNode => ({
  '@context': CONTEXT,
  '@type': 'CollectionPage',
  name: input.name,
  description: page.description,
  url: page.url,
  inLanguage: LANGUAGE,
  isPartOf: { '@id': websiteID(page.origin) },
  ...(input.items === undefined
    ? {}
    : {
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: input.items.slice(0, COLLECTION_ITEM_LIMIT).map((item, index) => ({ '@type': 'ListItem', position: index + 1, url: new URL(item.path, page.origin).href, name: item.name })),
        },
      }),
});

export const buildJSONLD = (input: StructuredDataInput, page: StructuredDataPage): JSONLD => {
  switch (input.type) {
    case 'home':
      return buildHome(page);
    case 'profilePage':
      return buildProfilePage(input, page);
    case 'blogPosting':
      return buildBlogPosting(input, page);
    case 'creativeWork':
      return buildCreativeWork(input, page);
    case 'collectionPage':
      return buildCollectionPage(input, page);
  }
};

export const buildBreadcrumbJSONLD = (items: readonly BreadcrumbItem[]): JSONLD => ({
  '@context': CONTEXT,
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url })),
});

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// Google wants a timezone on uploadDate; the site's dates are JST calendar days.
const normalizeUploadDate = (date: string): string => (DATE_ONLY.test(date) ? `${date}T00:00:00+09:00` : date);

export const buildVideoObjectJSONLD = (video: VideoInput, page: StructuredDataPage): JSONLD => ({
  '@context': CONTEXT,
  '@type': 'VideoObject',
  name: video.name,
  description: video.description,
  thumbnailUrl: page.image ?? `${page.origin}/og-default.png`,
  uploadDate: normalizeUploadDate(video.uploadDate),
  contentUrl: new URL(video.url, page.origin).href,
  inLanguage: LANGUAGE,
  publisher: { '@id': personID(page.origin) },
  isPartOf: { '@id': websiteID(page.origin) },
});

// JSON for a `<script type="application/ld+json">` body: `<` is escaped so a CMS
// string like `</script>` cannot end the element (JSON.parse still reads it back).
export const serializeJSONLD = (value: JSONLD): string => JSON.stringify(value).replace(/</g, '\\u003c');
