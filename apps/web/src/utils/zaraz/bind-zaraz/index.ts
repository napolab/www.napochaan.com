import { resolveContentContext, NOT_FOUND_CONTEXT } from '../resolve-content-context';
import { OTHER_LINK_LOCATION, resolveLinkLocation } from '../resolve-link-location';
import { resolveLinkPosition } from '../resolve-link-position';
import { zarazSet, zarazTrack } from '../zaraz-client';

import type { ZarazHost } from '../zaraz-client';

// Draft Live Preview frames (/blog/preview/<id>, same for other sections) are not
// published content: no Zaraz/GA4 dimension, link or event is ever sent from them.
const PREVIEW_PATH = /^\/[^/]+\/preview(\/|$)/;

export const isPreviewPath = (pathname: string): boolean => PREVIEW_PATH.test(pathname);

export const PAGE_KIND_ATTRIBUTE = 'data-page-kind';
export const FORM_NAME_ATTRIBUTE = 'data-form-name';

type PageSource = { location: { pathname: string }; document: Pick<Document, 'body' | 'addEventListener'> };

// Sets the per-page dimensions. Called on every `astro:page-load` (initial load and each
// ClientRouter navigation); `data-page-kind="not_found"` on <body> (set by the layout for
// the 404 screen) wins over the URL.
export const publishPageContext = (host: ZarazHost, source: PageSource): void => {
  if (isPreviewPath(source.location.pathname)) return;
  const isNotFound = source.document.body?.getAttribute(PAGE_KIND_ATTRIBUTE) === 'not_found';
  const context = isNotFound ? NOT_FOUND_CONTEXT : resolveContentContext(source.location.pathname);
  zarazSet(host, 'content_type', context.type);
  zarazSet(host, 'content_slug', context.slug);
  if (isNotFound) zarazTrack(host, 'page_not_found', { page_path: source.location.pathname });
};

// Capture-phase on window so it runs before Zaraz's own click listener.
export const publishLinkLocation = (host: ZarazHost, event: Pick<Event, 'target'>): void => {
  if (isPreviewPath(window.location.pathname)) return;
  zarazSet(host, 'link_location', resolveLinkLocation(event.target));
};

const LINK_TEXT_MAX_LENGTH = 80;

const findAnchor = (target: EventTarget | null): HTMLAnchorElement | null => {
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLAnchorElement>('a[href]');
};

// Same-origin, same-tab navigation links only: external links are covered by Zaraz's
// own outbound click trigger, and `target=_blank` is not an in-site navigation.
const isInternalNavigation = (anchor: HTMLAnchorElement, origin: string): boolean => {
  if (anchor.origin !== origin) return false;
  return anchor.target !== '_blank';
};

// Additive detail parameters: `link_position` (only for regions with a mapping) and
// `article_slug` (only on a /blog/<slug> post page).
const detailParams = (linkLocation: string, pathname: string): Record<string, string> => {
  const position = resolveLinkPosition(linkLocation);
  const context = resolveContentContext(pathname);
  return {
    ...(position === undefined ? {} : { link_position: position }),
    ...(context.type === 'blog' ? { article_slug: context.slug } : {}),
  };
};

// Tracks nav/CTA clicks only: links outside every `data-link-location` region
// (`other`) are skipped to keep the event volume down. Capture-phase, one call per click.
export const publishInternalLinkClick = (host: ZarazHost, event: Pick<Event, 'target'>): void => {
  if (isPreviewPath(window.location.pathname)) return;
  const anchor = findAnchor(event.target);
  if (anchor === null) return;
  if (!isInternalNavigation(anchor, window.location.origin)) return;
  const linkLocation = resolveLinkLocation(anchor);
  if (linkLocation === OTHER_LINK_LOCATION) return;
  zarazTrack(host, 'internal_link_click', {
    link_url: `${anchor.pathname}${anchor.search}`,
    link_location: linkLocation,
    link_text: (anchor.textContent ?? '').trim().slice(0, LINK_TEXT_MAX_LENGTH),
    ...detailParams(linkLocation, window.location.pathname),
  });
};

// Fires `contact_form_start` once per form element (a re-visited /contact has a new form).
export const createFormStartTracker = (host: ZarazHost) => {
  const started = new WeakSet<Element>();
  return (event: Pick<Event, 'target'>): void => {
    const { target } = event;
    if (!(target instanceof Element)) return;
    const form = target.closest(`[${FORM_NAME_ATTRIBUTE}]`);
    if (form === null || started.has(form)) return;
    started.add(form);
    const formName = form.getAttribute(FORM_NAME_ATTRIBUTE);
    if (formName === null || formName === '') return;
    zarazTrack(host, 'contact_form_start', { form_name: formName });
  };
};

type BindTarget = ZarazHost & PageSource & Pick<Window, 'addEventListener'> & { __zarazBound?: true };

// Installed once per document from the layout (module script). `host.zaraz` is read at
// call time, so a Zaraz that loads after this runs is still picked up.
export const bindZaraz = (win: BindTarget): void => {
  if (win.__zarazBound) return;
  if (isPreviewPath(win.location.pathname)) return;
  win.__zarazBound = true;
  win.addEventListener(
    'click',
    (event) => {
      publishLinkLocation(win, event);
      publishInternalLinkClick(win, event);
    },
    { capture: true },
  );
  win.addEventListener('input', createFormStartTracker(win), { capture: true });
  win.document.addEventListener('astro:page-load', () => publishPageContext(win, win));
};
