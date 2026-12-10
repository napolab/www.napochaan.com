import { describe, expect, it } from 'vitest';

import { XEmbed } from '.';

const ID = '1234567890123456789';
const URL_HTTPS = `https://x.com/naporitan/status/${ID}`;

// The Payload text-field `validate` receives (value, options) at runtime, but
// the options object shape varies by field kind. Our validate only reads the
// value, so a minimal stub is enough — cast via a helper to keep tests terse.
const runURLValidate = (value: unknown): string | true | Promise<string | true> => {
  const url = XEmbed.fields.find((field) => 'name' in field && field.name === 'url');
  if (url?.type !== 'text' || url.validate === undefined) throw new Error('url field missing validate');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- minimal validate stub
  return url.validate(value as never, {} as any);
};

describe('XEmbed block definition', () => {
  it('uses the hyphenated slug "x-embed"', () => {
    expect(XEmbed.slug).toBe('x-embed');
  });

  it('has a required url field', () => {
    const url = XEmbed.fields.find((field) => 'name' in field && field.name === 'url');
    expect(url?.type).toBe('text');
    expect(url && 'required' in url ? url.required : false).toBe(true);
  });

  it('has an optional caption field', () => {
    const caption = XEmbed.fields.find((field) => 'name' in field && field.name === 'caption');
    expect(caption?.type).toBe('text');
    expect(caption && 'required' in caption ? caption.required : false).not.toBe(true);
  });

  it('url validate accepts x.com, twitter.com and /i/status/ URLs', () => {
    expect(runURLValidate(URL_HTTPS)).toBe(true);
    expect(runURLValidate(`https://twitter.com/naporitan/status/${ID}?s=20`)).toBe(true);
    expect(runURLValidate(`https://x.com/i/status/${ID}`)).toBe(true);
  });

  it('url validate rejects a non-post URL with a message', () => {
    expect(typeof runURLValidate('https://x.com/naporitan')).toBe('string');
    expect(typeof runURLValidate('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('string');
  });

  it('url validate rejects an empty string with a required-field message', () => {
    expect(typeof runURLValidate('')).toBe('string');
  });
});

describe('XEmbed markdown export (jsx converter)', () => {
  // The Payload transformer wires lexicalToMarkdown for nested-node conversion;
  // this block's export does not use it — a typed stub matches the call shape.
  const lexicalToMarkdown = () => '';

  it('exports a URL-only field set as a bare URL line', () => {
    expect(XEmbed.jsx.export({ fields: { url: URL_HTTPS }, lexicalToMarkdown })).toBe(URL_HTTPS);
  });

  it('exports URL + caption as a [caption](url) line', () => {
    expect(XEmbed.jsx.export({ fields: { url: URL_HTTPS, caption: 'VJ' }, lexicalToMarkdown })).toBe(`[VJ](${URL_HTTPS})`);
  });

  it('escapes [ and ] in the exported caption', () => {
    expect(XEmbed.jsx.export({ fields: { url: URL_HTTPS, caption: 'a [b] c' }, lexicalToMarkdown })).toBe(`[a \\[b\\] c](${URL_HTTPS})`);
  });

  it('exports a caption-less emphasis-prone URL in the canonical /i/status/<ID> form', () => {
    expect(XEmbed.jsx.export({ fields: { url: 'https://x.com/_a_/status/1' }, lexicalToMarkdown })).toBe('https://x.com/i/status/1');
  });
});

// この block は Markdown import に参加しない(公開構文はリンク行で、取り込みは
// 汎用 link-embed transform + ./embed-provider が担う)。BlockJSX 型が import を必須にしている
// ための意図的な dead スタブであることをピン留めする。
describe('XEmbed jsx import stub is intentionally dead', () => {
  it('customStartRegex matches no line at all', () => {
    for (const line of ['```x-embed', URL_HTTPS, `[cap](${URL_HTTPS})`, '', '<x-embed>']) {
      expect(XEmbed.jsx.customStartRegex?.test(line)).toBe(false);
    }
  });

  it('import always returns false', () => {
    const markdownToLexical = () => ({});
    expect(XEmbed.jsx.import({ children: URL_HTTPS, closeMatch: null, markdownToLexical, props: {} })).toBe(false);
  });
});
