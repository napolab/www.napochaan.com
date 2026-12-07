import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { bindZaraz, createFormStartTracker, publishPageContext } from './index';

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
