import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { bindZaraz, createFormStartTracker, isPreviewPath, publishInternalLinkClick, publishLinkLocation, publishPageContext } from './index';

import type { ZarazHost } from '../zaraz-client';

const fakeZaraz = () => ({ set: vi.fn(), track: vi.fn() });

afterEach(() => {
  document.body.replaceChildren();
  document.body.removeAttribute('data-page-kind');
  Reflect.deleteProperty(window, 'zaraz');
});

describe('publishPageContext', () => {
  it('publishes the type and slug for the pathname', () => {
    const zaraz = fakeZaraz();
    publishPageContext({ zaraz }, { location: { pathname: '/blog/hello' }, document });
    expect(zaraz.set).toHaveBeenCalledWith('content_type', 'blog', { scope: 'page' });
    expect(zaraz.set).toHaveBeenCalledWith('content_slug', 'hello', { scope: 'page' });
    expect(zaraz.track).not.toHaveBeenCalled();
  });

  it('publishes not_found and tracks page_not_found when the page is marked', () => {
    document.body.setAttribute('data-page-kind', 'not_found');
    const zaraz = fakeZaraz();
    publishPageContext({ zaraz }, { location: { pathname: '/blog/missing' }, document });
    expect(zaraz.set).toHaveBeenCalledWith('content_type', 'not_found', { scope: 'page' });
    expect(zaraz.set).toHaveBeenCalledWith('content_slug', '', { scope: 'page' });
    expect(zaraz.track).toHaveBeenCalledWith('page_not_found', { page_path: '/blog/missing' });
  });

  it('is a no-op without zaraz', () => {
    expect(() => publishPageContext({}, { location: { pathname: '/' }, document })).not.toThrow();
  });
});

describe('preview exclusion', () => {
  it.each([
    ['/blog/preview/12', true],
    ['/blog/preview', true],
    ['/works/preview/3', true],
    ['/blog/previewed', false],
    ['/blog/hello', false],
  ])('isPreviewPath(%s) = %s', (path, expected) => {
    expect(isPreviewPath(path)).toBe(expected);
  });

  it('publishPageContext sends nothing on a preview path', () => {
    const zaraz = fakeZaraz();
    publishPageContext({ zaraz }, { location: { pathname: '/blog/preview/1' }, document });
    expect(zaraz.set).not.toHaveBeenCalled();
    expect(zaraz.track).not.toHaveBeenCalled();
  });

  it('click publishers send nothing on a preview path', () => {
    window.history.pushState({}, '', '/blog/preview/1');
    try {
      const zaraz = fakeZaraz();
      document.body.innerHTML = '<footer data-link-location="footer"><a id="a" href="/privacy">p</a></footer>';
      const target = document.getElementById('a');
      publishLinkLocation({ zaraz }, { target });
      publishInternalLinkClick({ zaraz }, { target });
      expect(zaraz.set).not.toHaveBeenCalled();
      expect(zaraz.track).not.toHaveBeenCalled();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});

describe('internal_link_click detail params', () => {
  const clickAt = (path: string, html: string) => {
    window.history.pushState({}, '', path);
    const zaraz = fakeZaraz();
    document.body.innerHTML = html;
    publishInternalLinkClick({ zaraz }, { target: document.getElementById('a') });
    window.history.pushState({}, '', '/');
    return zaraz.track;
  };

  it('adds link_position and article_slug on a blog post', () => {
    const track = clickAt('/blog/hello', '<div data-link-location="article_body"><a id="a" href="/works/x">w</a></div>');
    expect(track).toHaveBeenCalledWith('internal_link_click', { link_url: '/works/x', link_location: 'article_body', link_text: 'w', link_position: 'body', article_slug: 'hello' });
  });

  it('omits article_slug off a post page and link_position for unmapped regions', () => {
    const track = clickAt('/works/x', '<section data-link-location="list"><a id="a" href="/works/y">y</a></section>');
    expect(track).toHaveBeenCalledWith('internal_link_click', { link_url: '/works/y', link_location: 'list', link_text: 'y' });
  });

  it('does not treat the blog list as an article', () => {
    const track = clickAt('/blog', '<nav data-link-location="header"><a id="a" href="/about">a</a></nav>');
    expect(track).toHaveBeenCalledWith('internal_link_click', { link_url: '/about', link_location: 'header', link_text: 'a', link_position: 'header' });
  });
});

describe('createFormStartTracker', () => {
  const setup = (host: ZarazHost) => {
    document.body.innerHTML = '<form data-form-name="contact"><input id="a" /><textarea id="b"></textarea></form><input id="outside" />';
    return createFormStartTracker(host);
  };
  const target = (id: string) => ({ target: document.getElementById(id) });

  it('tracks only the first input of a form', () => {
    const zaraz = fakeZaraz();
    const onInput = setup({ zaraz });
    onInput(target('a'));
    onInput(target('b'));
    expect(zaraz.track).toHaveBeenCalledTimes(1);
    expect(zaraz.track).toHaveBeenCalledWith('contact_form_start', { form_name: 'contact' });
  });

  it('ignores inputs outside a named form', () => {
    const zaraz = fakeZaraz();
    setup({ zaraz })(target('outside'));
    expect(zaraz.track).not.toHaveBeenCalled();
  });
});

describe('publishInternalLinkClick', () => {
  const expectedPosition: Record<string, string> = { contact_cta: 'cta', about_cta: 'cta', works_index_cta: 'cta', booking_cta: 'cta', footer: 'footer' };
  const click = (host: ZarazHost, html: string, id = 'a') => {
    document.body.innerHTML = html;
    publishInternalLinkClick(host, { target: document.getElementById(id) });
  };

  it.each(['contact_cta', 'about_cta', 'works_index_cta', 'booking_cta', 'footer'])('attributes a link inside %s to that region', (location) => {
    const zaraz = fakeZaraz();
    click({ zaraz }, `<section data-link-location="${location}"><p><a id="a" href="/contact?topic=work">contact →</a></p></section>`);
    expect(zaraz.track).toHaveBeenCalledWith('internal_link_click', {
      link_url: '/contact?topic=work',
      link_location: location,
      link_text: 'contact →',
      ...(expectedPosition[location] === undefined ? {} : { link_position: expectedPosition[location] }),
    });
  });

  it('does not count the external X DM link as an internal click', () => {
    const zaraz = fakeZaraz();
    click({ zaraz }, '<div data-link-location="booking_cta"><a id="a" href="https://x.com/messages/compose?recipient_id=1" target="_blank" data-booking-dm>dm</a></div>');
    expect(zaraz.track).not.toHaveBeenCalled();
  });

  it('tracks a same-origin link inside a tagged region', () => {
    const zaraz = fakeZaraz();
    click({ zaraz }, '<nav data-link-location="header"><a id="a" href="/works?x=1#top">  works  </a></nav>');
    expect(zaraz.track).toHaveBeenCalledWith('internal_link_click', { link_url: '/works?x=1', link_location: 'header', link_text: 'works', link_position: 'header' });
  });

  it('finds the anchor from a nested child and caps the text at 80 chars', () => {
    const zaraz = fakeZaraz();
    click({ zaraz }, `<div data-link-location="footer"><a href="/about"><span id="a">${'x'.repeat(100)}</span></a></div>`);
    expect(zaraz.track).toHaveBeenCalledWith('internal_link_click', { link_url: '/about', link_location: 'footer', link_text: 'x'.repeat(80), link_position: 'footer' });
  });

  it('ignores links without a tagged region, external, target=_blank and non-links', () => {
    const zaraz = fakeZaraz();
    click({ zaraz }, '<a id="a" href="/about">a</a>');
    click({ zaraz }, '<div data-link-location="footer"><a id="a" href="https://example.com/x">a</a></div>');
    click({ zaraz }, '<div data-link-location="footer"><a id="a" href="/about" target="_blank">a</a></div>');
    click({ zaraz }, '<div data-link-location="footer"><button id="a">a</button></div>');
    expect(zaraz.track).not.toHaveBeenCalled();
  });

  it('is a no-op without zaraz', () => {
    expect(() => click({}, '<div data-link-location="footer"><a id="a" href="/about">a</a></div>')).not.toThrow();
  });
});

describe('bindZaraz', () => {
  // Installed once, like the layout's module script; a second call must stay a no-op.
  beforeAll(() => {
    bindZaraz(window);
    bindZaraz(window);
  });

  it('sets link_location in the capture phase, before a bubble listener', () => {
    const order: string[] = [];
    const zaraz = { set: vi.fn(() => order.push('set')), track: vi.fn() };
    Object.assign(window, { zaraz });
    document.body.innerHTML = '<footer data-link-location="footer"><a id="in" href="#x">x</a></footer><a id="out" href="#y">y</a>';
    document.addEventListener('click', () => order.push('zaraz-click'), { once: true });
    document.getElementById('in')?.click();
    expect(order).toEqual(['set', 'zaraz-click']);
    expect(zaraz.set).toHaveBeenCalledWith('link_location', 'footer', { scope: 'page' });
    document.getElementById('out')?.click();
    expect(zaraz.set).toHaveBeenLastCalledWith('link_location', 'other', { scope: 'page' });
  });

  it('tracks an internal link click once per click', () => {
    const zaraz = fakeZaraz();
    Object.assign(window, { zaraz });
    document.body.innerHTML = '<footer data-link-location="footer"><a id="in" href="/privacy">privacy</a></footer>';
    document.addEventListener('click', (event) => event.preventDefault(), { once: true });
    document.getElementById('in')?.click();
    expect(zaraz.track).toHaveBeenCalledTimes(1);
    expect(zaraz.track).toHaveBeenCalledWith('internal_link_click', { link_url: '/privacy', link_location: 'footer', link_text: 'privacy', link_position: 'footer' });
  });

  it('binds once and republishes on every astro:page-load', () => {
    const zaraz = fakeZaraz();
    Object.assign(window, { zaraz });
    document.dispatchEvent(new Event('astro:page-load'));
    document.dispatchEvent(new Event('astro:page-load'));
    expect(zaraz.set.mock.calls.filter(([key]) => key === 'content_type')).toHaveLength(2);
  });

  it('does not throw on click or page-load without zaraz', () => {
    document.body.innerHTML = '<a id="a" href="#z">z</a>';
    expect(() => document.getElementById('a')?.click()).not.toThrow();
    expect(() => document.dispatchEvent(new Event('astro:page-load'))).not.toThrow();
  });
});
