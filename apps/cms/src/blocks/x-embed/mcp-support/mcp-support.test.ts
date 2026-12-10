import { describe, expect, it } from 'vitest';

import { xEmbedProvider } from '../embed-provider';

import { xEmbedMcpSupport } from '.';

const ID = '1234567890123456789';
const URL_HTTPS = `https://x.com/naporitan/status/${ID}`;

describe('xEmbedMcpSupport.blockType', () => {
  it('is "x-embed"', () => {
    expect(xEmbedMcpSupport.blockType).toBe('x-embed');
  });
});

// 単独行の emphasis-prone な X URL は lexical の italic/bold transformer に分割されて
// 埋め込みにならず URL も壊れる(実測)。write 側では回復指示つきで明示的に拒否する
// (mcp-write-strict)。
describe('xEmbedMcpSupport.validateFences', () => {
  const validate = (markdown: string): string[] => xEmbedMcpSupport.validateFences(markdown);

  it('rejects a bare emphasis-prone X URL line with a recovery hint', () => {
    const errors = validate(['intro', '', 'https://x.com/_a_/status/1', '', 'outro'].join('\n'));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('[キャプション](URL)');
    expect(errors[0]).toContain('https://x.com/i/status/<ID>');
    expect(errors[0]).toContain('該当行: https://x.com/_a_/status/1');
  });

  it('rejects * and query-side _x_ forms, and checks the trimmed line', () => {
    expect(validate('https://x.com/naporitan/status/1?t=_x_')).toHaveLength(1);
    expect(validate('https://x.com/naporitan/status/1?t=*x*')).toHaveLength(1);
    expect(validate('   https://x.com/_a_/status/1   ')).toHaveLength(1);
  });

  it('conservatively rejects a word-boundary _ even where lexical would leave it intact (_na_po_)', () => {
    expect(validate('https://x.com/_na_po_/status/1')).toHaveLength(1);
  });

  it('reports one violation per offending line', () => {
    expect(validate(['https://x.com/_a_/status/1', '', 'https://x.com/__ab__/status/2'].join('\n'))).toHaveLength(2);
  });

  it('accepts a safe bare X URL line', () => {
    expect(validate(`intro\n\n${URL_HTTPS}\n\noutro`)).toEqual([]);
    expect(validate('https://x.com/a_b/status/1')).toEqual([]);
  });

  it('accepts the [キャプション](URL) form even when the URL is emphasis-prone', () => {
    expect(validate('[cap](https://x.com/_a_/status/1)')).toEqual([]);
  });

  it('does not check URLs with other text around them (inline links)', () => {
    expect(validate('see https://x.com/_a_/status/1 here')).toEqual([]);
  });

  it('does not scan inside ``` fences (example text)', () => {
    expect(validate(['```', 'https://x.com/_a_/status/1', '```'].join('\n'))).toEqual([]);
  });

  it('does not flag non-X URLs', () => {
    expect(validate('https://example.com/_a_/status/1')).toEqual([]);
  });
});

// 変換規則の網羅は provider 単体(../embed-provider/embed-provider.test.ts)と
// 汎用層(src/utils/lexical/link-embed/link-embed.test.ts)の責務。
describe('xEmbedMcpSupport.linkEmbedProvider', () => {
  it('exposes the x embed provider for the registry to compose', () => {
    expect(xEmbedMcpSupport.linkEmbedProvider).toBe(xEmbedProvider);
  });
});

describe('xEmbedMcpSupport.extractMediaIDs', () => {
  it('never reports media ids (embed only references X URLs)', () => {
    expect(xEmbedMcpSupport.extractMediaIDs(`intro\n\n${URL_HTTPS}`)).toEqual([]);
  });
});

describe('xEmbedMcpSupport.syntaxHelp', () => {
  it('documents the standalone link syntax with accepted URL shapes', () => {
    expect(xEmbedMcpSupport.syntaxHelp).toContain('[キャプション](URL)');
    expect(xEmbedMcpSupport.syntaxHelp).toContain('https://x.com/<user>/status/<ID>');
    expect(xEmbedMcpSupport.syntaxHelp).toContain('twitter.com');
  });

  it('notes that inline links stay links', () => {
    expect(xEmbedMcpSupport.syntaxHelp).toContain('インライン');
  });

  it('warns about _ / * emphasis and points to the safe alternatives', () => {
    expect(xEmbedMcpSupport.syntaxHelp).toContain('_');
    expect(xEmbedMcpSupport.syntaxHelp).toContain('*');
    expect(xEmbedMcpSupport.syntaxHelp).toContain('https://x.com/i/status/<ID>');
  });
});
