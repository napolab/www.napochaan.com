import { describe, expect, it } from 'vitest';

import { xEmbedProvider } from '../embed-provider';
import { formatXEmbedMarkdown } from '../markdown-format';

import { xEmbedMcpSupport } from '.';

const ID = '1234567890123456789';
const URL_HTTPS = `https://x.com/naporitan/status/${ID}`;

describe('xEmbedMcpSupport.blockType', () => {
  it('is "x-embed"', () => {
    expect(xEmbedMcpSupport.blockType).toBe('x-embed');
  });
});

// 単独行の emphasis-prone な X URL は lexical の text format transformer に分割されて
// 埋め込みにならず URL も壊れる。[caption](URL) の caption の対になる記号も書式に食われて
// 黙って消える(実測)。write 側では回復指示つきで明示的に拒否する(mcp-write-strict)。
describe('xEmbedMcpSupport.validateFences', () => {
  const validate = (markdown: string): string[] => xEmbedMcpSupport.validateFences(markdown);

  it('rejects a bare emphasis-prone X URL line with an escape hint, the caption alternative and the line quoted', () => {
    const errors = validate(['intro', '', 'https://x.com/_a_/status/1', '', 'outro'].join('\n'));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('\\_ / \\* / \\` / \\~');
    expect(errors[0]).toContain('[キャプション](URL)');
    expect(errors[0]).toContain('該当行: https://x.com/_a_/status/1');
  });

  it('rejects *, ~~, ` and query-side _x_ forms, and checks the trimmed line', () => {
    expect(validate('https://x.com/naporitan/status/1?t=_x_')).toHaveLength(1);
    expect(validate('https://x.com/naporitan/status/1?t=*x*')).toHaveLength(1);
    expect(validate('https://x.com/naporitan/status/1?t=a~~b~~')).toHaveLength(1);
    expect(validate('https://x.com/naporitan/status/1?t=a`b`')).toHaveLength(1);
    expect(validate('   https://x.com/_a_/status/1   ')).toHaveLength(1);
  });

  it('rejects a delimiter closed after two backslashes (lexical still closes on \\\\_)', () => {
    expect(validate('https://x.com/naporitan/status/1?t=_x\\\\_')).toHaveLength(1);
  });

  it('reports one violation per offending line', () => {
    expect(validate(['https://x.com/_a_/status/1', '', 'https://x.com/__ab__/status/2'].join('\n'))).toHaveLength(2);
  });

  it('accepts a safe bare X URL line, including a single unpairable _', () => {
    expect(validate(`intro\n\n${URL_HTTPS}\n\noutro`)).toEqual([]);
    expect(validate('https://x.com/a_b/status/1')).toEqual([]);
    expect(validate('https://x.com/_a/status/1')).toEqual([]);
  });

  it('accepts the backslash-escaped form', () => {
    expect(validate('https://x.com/\\_a\\_/status/1')).toEqual([]);
    expect(validate('https://x.com/a/status/1?t=a\\~\\~b\\~\\~')).toEqual([]);
  });

  it('accepts the [キャプション](URL) form even when the URL is emphasis-prone', () => {
    expect(validate('[cap](https://x.com/_a_/status/1)')).toEqual([]);
  });

  it('rejects a [caption](URL) line whose caption has unescaped emphasis markers', () => {
    const line = `[@_napo_ の VJ](${URL_HTTPS})`;
    const errors = validate(line);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('キャプション');
    expect(errors[0]).toContain('\\_ / \\* / \\` / \\~');
    expect(errors[0]).toContain(`該当行: ${line}`);
    expect(validate(`[a ~~b~~ c](${URL_HTTPS})`)).toHaveLength(1);
    expect(validate(`[a \`b\` c](${URL_HTTPS})`)).toHaveLength(1);
  });

  it('accepts a [caption](URL) line whose caption markers are escaped', () => {
    expect(validate(`[@\\_napo\\_ の VJ](${URL_HTTPS})`)).toEqual([]);
  });

  it('does not check URLs with other text around them (inline links)', () => {
    expect(validate('see https://x.com/_a_/status/1 here')).toEqual([]);
    expect(validate(`see [@_napo_](${URL_HTTPS}) here`)).toEqual([]);
  });

  it('does not scan inside ``` fences (example text)', () => {
    expect(validate(['```', 'https://x.com/_a_/status/1', '```'].join('\n'))).toEqual([]);
  });

  it('does not flag non-X URLs', () => {
    expect(validate('https://example.com/_a_/status/1')).toEqual([]);
    expect(validate('[@_napo_](https://example.com/a)')).toEqual([]);
  });

  it('accepts every export of an emphasis-prone URL / caption (get_post output passes update_post)', () => {
    const urls = ['https://x.com/_a_/status/1', 'https://x.com/__ab__/status/2', 'https://x.com/a/status/1?t=a~~b~~', 'https://x.com/a/status/1?t=_x\\\\_', 'https://x.com/a/status/1?t=\\_x\\_'];
    const captions = ['', '@_napo_ の VJ', 'a *b* c', 'a `b` c', 'a ~~b~~ c', 'a \\_b\\_ c'];
    for (const url of urls) {
      for (const caption of captions) expect(validate(formatXEmbedMarkdown(url, caption))).toEqual([]);
    }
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

  it('explains the escape hatch for emphasis markers in URLs and captions', () => {
    expect(xEmbedMcpSupport.syntaxHelp).toContain('\\_ / \\* / \\` / \\~');
    expect(xEmbedMcpSupport.syntaxHelp).toContain('キャプション側も');
    expect(xEmbedMcpSupport.syntaxHelp).not.toContain('/i/status/');
  });
});
