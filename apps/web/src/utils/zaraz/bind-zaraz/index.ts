import { resolveContentContext, NOT_FOUND_CONTEXT } from '../resolve-content-context';
import { resolveLinkLocation } from '../resolve-link-location';
import { zarazSet, zarazTrack } from '../zaraz-client';

import type { ZarazHost } from '../zaraz-client';

export const PAGE_KIND_ATTRIBUTE = 'data-page-kind';
export const FORM_NAME_ATTRIBUTE = 'data-form-name';

type PageSource = { location: { pathname: string }; document: Pick<Document, 'body' | 'addEventListener'> };

// Sets the per-page dimensions. Called on every `astro:page-load` (initial load and each
// ClientRouter navigation); `data-page-kind="not_found"` on <body> (set by the layout for
// the 404 screen) wins over the URL.
export const publishPageContext = (host: ZarazHost, source: PageSource): void => {
  const isNotFound = source.document.body?.getAttribute(PAGE_KIND_ATTRIBUTE) === 'not_found';
  const context = isNotFound ? NOT_FOUND_CONTEXT : resolveContentContext(source.location.pathname);
  zarazSet(host, 'content_type', context.type);
  zarazSet(host, 'content_slug', context.slug);
  if (isNotFound) zarazTrack(host, 'page_not_found', { page_path: source.location.pathname });
};

// Capture-phase on window so it runs before Zaraz's own click listener.
export const publishLinkLocation = (host: ZarazHost, event: Pick<Event, 'target'>): void => {
  zarazSet(host, 'link_location', resolveLinkLocation(event.target));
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
  win.__zarazBound = true;
  win.addEventListener('click', (event) => publishLinkLocation(win, event), { capture: true });
  win.addEventListener('input', createFormStartTracker(win), { capture: true });
  win.document.addEventListener('astro:page-load', () => publishPageContext(win, win));
};
