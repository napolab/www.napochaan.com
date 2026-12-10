import { render } from 'vitest-browser-react';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { X_EMBED_FALLBACK_ATTRIBUTE, X_EMBED_TARGET_ATTRIBUTE } from './markers';
import { XEmbed, xEmbedBlockConverters, xEmbedOf } from './index';

import type { ReactNode } from 'react';

const URL_POST = 'https://x.com/jack/status/20';

const blockNode = (fields: Record<string, unknown>): Record<string, unknown> => ({
  type: 'block',
  fields: { id: 'x', blockType: 'x-embed', ...fields },
  format: '',
  version: 2,
});

const renderXEmbed = (fields: Record<string, unknown>): ReactNode => {
  const converter = xEmbedBlockConverters['x-embed'];
  if (typeof converter !== 'function') throw new Error('x-embed converter must be a function');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- minimal converter-arg stub
  return converter({ node: blockNode(fields), childIndex: 0, converters: {}, nodesToJSX: () => [], parent: {} } as any);
};

describe('xEmbedOf', () => {
  it('parses the post and keeps the caption', () => {
    expect(xEmbedOf({ url: URL_POST, caption: 'cap' })).toEqual({ url: URL_POST, caption: 'cap', post: { statusID: '20', screenName: 'jack' } });
  });

  it('drops an empty caption', () => {
    expect(xEmbedOf({ url: URL_POST, caption: '' })?.caption).toBeUndefined();
  });

  it('is undefined for a missing or unparseable URL', () => {
    expect(xEmbedOf({})).toBeUndefined();
    expect(xEmbedOf({ url: 'https://example.com/jack/status/20' })).toBeUndefined();
  });
});

describe('xEmbedBlockConverters x-embed', () => {
  it('renders a figure whose widget target holds a fallback link to the post', async () => {
    const { container } = await render(<>{renderXEmbed({ url: URL_POST })}</>);
    const link = page.getByRole('link', { name: /@jack のポストを X で見る/ });
    await expect.element(link).toHaveAttribute('href', URL_POST);
    await expect.element(link).toHaveAttribute('target', '_blank');
    await expect.element(link).toHaveAttribute('rel', 'noopener noreferrer');
    // The marker the ready state hides must reach the rendered <a> through react-aria's Link.
    await expect.element(link).toHaveAttribute(X_EMBED_FALLBACK_ATTRIBUTE);
    const target = container.querySelector(`figure > [${X_EMBED_TARGET_ATTRIBUTE}]`);
    expect(target?.contains(link.element())).toBe(true);
  });

  it('shows the post path under the label', async () => {
    await render(<>{renderXEmbed({ url: URL_POST })}</>);
    await expect.element(page.getByRole('link')).toHaveTextContent('x.com/jack/status/20');
  });

  it('labels an /i/status/ post without a screen name', async () => {
    await render(<>{renderXEmbed({ url: 'https://x.com/i/status/20' })}</>);
    await expect.element(page.getByRole('link', { name: /^X のポストを見る/ })).toBeInTheDocument();
  });

  it('starts without a data-state (the fallback is the resting state)', async () => {
    const { container } = await render(<>{renderXEmbed({ url: URL_POST })}</>);
    expect(container.querySelector('figure')?.hasAttribute('data-state')).toBe(false);
  });

  it('renders the caption as a figcaption when provided, and omits it otherwise', async () => {
    const withCaption = await render(<>{renderXEmbed({ url: URL_POST, caption: 'first post' })}</>);
    expect(withCaption.container.querySelector('figcaption')?.textContent).toBe('first post');
    const without = await render(<>{renderXEmbed({ url: URL_POST })}</>);
    expect(without.container.querySelector('figcaption')).toBeNull();
  });

  it('renders nothing for an unparseable or missing URL', async () => {
    const invalid = await render(<>{renderXEmbed({ url: 'https://example.com/jack/status/20' })}</>);
    expect(invalid.container.querySelector('figure')).toBeNull();
    const missing = await render(<>{renderXEmbed({})}</>);
    expect(missing.container.querySelector('figure')).toBeNull();
  });

  it('XEmbed renders the same markup as the converter', async () => {
    const embed = xEmbedOf({ url: URL_POST, caption: 'cap' });
    if (embed === undefined) throw new Error('expected an embed');
    const direct = await render(<XEmbed {...embed} />);
    const converted = await render(<>{renderXEmbed({ url: URL_POST, caption: 'cap' })}</>);
    expect(direct.container.innerHTML).toBe(converted.container.innerHTML);
  });
});
