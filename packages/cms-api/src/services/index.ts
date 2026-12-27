// Shared CMS contract: DTO types and service interfaces only. No implementation.
// DTOs mirror the web domain types field-for-field except that Lexical editor
// state is carried as a JSON string (`*JSON`) to keep Hono's response-type
// inference shallow.

export type MediaRefDTO = { src: string; width: number; height: number };
export type SeoDTO = { title?: string; description?: string; image?: string };

export type PostDTO = {
  id: string;
  slug: string;
  index: string;
  title: string;
  readMin: number;
  date: string;
  excerpt: string;
  thumbnail?: MediaRefDTO;
  bodyJSON?: string;
  seo?: SeoDTO;
  // ISO 8601 (UTC) of the last CMS edit; feeds sitemap <lastmod>.
  updatedAt?: string;
};

export type NewsItemDTO = {
  id: string;
  slug: string;
  date: string;
  category: string;
  title: string;
  url?: string;
  bodyJSON?: string;
  seo?: SeoDTO;
  // ISO 8601 (UTC) of the last CMS edit; feeds sitemap <lastmod>.
  updatedAt?: string;
};

export type WorkRowDTO = {
  id: string;
  slug: string;
  no: string;
  title: string;
  type: string;
  year: number;
  date?: string;
  url?: string;
  thumbnail?: MediaRefDTO;
  description?: string;
  bodyJSON?: string;
  seo?: SeoDTO;
  // ISO 8601 (UTC) of the last CMS edit; feeds sitemap <lastmod>.
  updatedAt?: string;
};

export type GalleryPhotoDTO = { id: string; src: string; width: number; height: number; alt: string; caption?: string };
export type LogManualItemDTO = { id: string; title: string; date: string; meta: string; url?: string };

export type ProfileSkillGroupDTO = { category: string; items: string[] };
export type ProfileContactDTO = { label: string; handle: string; href: string };
export type ProfileDTO = {
  name: string;
  aka: string;
  now: string;
  team: string;
  tagline: string;
  bioJSON?: string;
  philosophyJSON?: string;
  love: string[];
  skillGroups: ProfileSkillGroupDTO[];
  contacts: ProfileContactDTO[];
};

// The `home` global: copy for the top page's Hero and `$ whoami` block. Every field is
// optional — absent/empty means "use the site's built-in default".
export type HomeDTO = {
  kicker: string;
  name: string;
  lead: string;
  sub: string;
  skills: string[];
  now: string;
  likes: string;
  wants: string;
  statement: string;
};

// `size` is always the whole object's, also when `body` carries one range of it.
export type MediaStat = { contentType: string; size: number; etag: string };
export type MediaFile = MediaStat & { body: ReadableStream<Uint8Array> };
// Byte positions, both inclusive (as in `Range: bytes=start-end`).
export type ByteRange = { start: number; end: number };

export interface ContentService<List, Item> {
  list(): Promise<List[]>;
  bySlug(slug: string): Promise<Item | undefined>;
  draft(id: string): Promise<Item | undefined>;
}

export interface NewsService extends ContentService<NewsItemDTO, NewsItemDTO> {
  latest(limit: number): Promise<NewsItemDTO[]>;
}

export interface DraftListService<T> {
  list(): Promise<T[]>;
  draftList(): Promise<T[]>;
}

export interface MediaService {
  stat(filename: string): Promise<MediaStat | undefined>;
  file(filename: string, range?: ByteRange): Promise<MediaFile | undefined>;
}

export interface CMSServices {
  blog: ContentService<PostDTO, PostDTO>;
  news: NewsService;
  works: ContentService<WorkRowDTO, WorkRowDTO>;
  gallery: DraftListService<GalleryPhotoDTO>;
  logs: DraftListService<LogManualItemDTO>;
  profile: { get(): Promise<ProfileDTO | undefined> };
  home: { get(): Promise<HomeDTO | undefined> };
  media: MediaService;
  preview: { verify(secret: string): boolean };
}
