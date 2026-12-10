import { describe, expect, it } from 'vitest';

import { youtubeEmbedProvider } from '../embed-provider';
import { formatYouTubeEmbedMarkdown } from '../markdown-format';

import { youtubeEmbedMcpSupport } from '.';

const ID = 'dQw4w9WgXcQ';
const URL_HTTPS = `https://www.youtube.com/watch?v=${ID}`;

describe('youtubeEmbedMcpSupport.blockType', () => {
  it('is "youtube-embed"', () => {
    expect(youtubeEmbedMcpSupport.blockType).toBe('youtube-embed');
  });
});

// 旧内部フェンスは廃止済み。素通しすると Code block の customStartRegex が行頭に
// 部分一致して silent 破壊(language: "youtube" + code 先頭 "-embed" 混入)になるため、
// write 側では回復指示つきで明示的に拒否する(mcp-write-strict)。
describe('youtubeEmbedMcpSupport.validateFences', () => {
  it('rejects the retired ```youtube-embed fence with a recovery hint pointing to the link syntax', () => {
    const md = ['```youtube-embed', URL_HTTPS, '```'].join('\n');
    const errors = youtubeEmbedMcpSupport.validateFences(md);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('廃止');
    expect(errors[0]).toContain('[キャプション](URL)');
    expect(errors[0]).toContain('該当行');
  });

  it('reports one violation per retired fence', () => {
    const fence = ['```youtube-embed', URL_HTTPS, '```'].join('\n');
    expect(youtubeEmbedMcpSupport.validateFences(`${fence}\n\n${fence}`)).toHaveLength(2);
  });

  it('does not flag ordinary code fences (other plugins own those)', () => {
    expect(youtubeEmbedMcpSupport.validateFences('```typescript\nconst x = 1;\n```')).toEqual([]);
  });

  it('does not flag the standalone link syntax', () => {
    expect(youtubeEmbedMcpSupport.validateFences(`intro\n\n${URL_HTTPS}\n\noutro`)).toEqual([]);
  });

  // 対になる _ / * を含む単独行 URL は lexical の italic/bold transformer に分割され、
  // 埋め込みにならず URL も壊れる(実測)。mcp-write-strict に従い回復指示つきで拒否する。
  describe('emphasis-prone standalone URL lines', () => {
    const PRONE = 'https://youtu.be/_abcdefghi_';

    it('rejects a standalone URL whose _ would be read as emphasis, with both escape hatches and the line quoted', () => {
      const errors = youtubeEmbedMcpSupport.validateFences(`intro\n\n${PRONE}\n\noutro`);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain('強調');
      expect(errors[0]).toContain('\\_');
      expect(errors[0]).toContain('[キャプション](URL)');
      expect(errors[0]).toContain(`該当行: ${PRONE}`);
    });

    it('rejects a standalone URL whose query contains *x*', () => {
      expect(youtubeEmbedMcpSupport.validateFences(`${URL_HTTPS}&t=*x*`)).toHaveLength(1);
    });

    it('rejects an indented standalone URL line (trimmed before checking)', () => {
      expect(youtubeEmbedMcpSupport.validateFences(`  ${PRONE}  `)).toHaveLength(1);
    });

    it('accepts the backslash-escaped form', () => {
      expect(youtubeEmbedMcpSupport.validateFences('https://youtu.be/\\_abcdefghi\\_')).toEqual([]);
      expect(youtubeEmbedMcpSupport.validateFences(`${URL_HTTPS}&t=\\*x\\*`)).toEqual([]);
    });

    it('accepts the [caption](URL) form', () => {
      expect(youtubeEmbedMcpSupport.validateFences(`[live](${PRONE})`)).toEqual([]);
    });

    it('accepts a URL with a single unpairable _', () => {
      expect(youtubeEmbedMcpSupport.validateFences('https://youtu.be/_abcdefghij')).toEqual([]);
    });

    it('ignores inline URLs inside a sentence (they never become embeds)', () => {
      expect(youtubeEmbedMcpSupport.validateFences(`見て ${PRONE} です`)).toEqual([]);
    });

    it('ignores non-YouTube URLs', () => {
      expect(youtubeEmbedMcpSupport.validateFences('https://example.com/_a_')).toEqual([]);
    });

    it('ignores lines inside ``` code fences (example text)', () => {
      expect(youtubeEmbedMcpSupport.validateFences(['```bash', PRONE, '```'].join('\n'))).toEqual([]);
    });

    it('accepts every caption-less export of an emphasis-prone URL (get_post output passes update_post)', () => {
      for (const url of [PRONE, 'https://youtu.be/__abcdefgh_', `${URL_HTTPS}&t=_x_`, `${URL_HTTPS}&t=*x*`, 'https://www.youtube.com/watch?v=_abcdefghi_&t=_x_']) {
        expect(youtubeEmbedMcpSupport.validateFences(formatYouTubeEmbedMarkdown(url, ''))).toEqual([]);
      }
    });
  });
});

// 変換規則の網羅は provider 単体(../embed-provider/embed-provider.test.ts)と
// 汎用層(src/utils/lexical/link-embed/link-embed.test.ts)の責務。registry 経由で
// block node になるまでの smoke は src/lib/mcp/markdown/markdown.test.ts が持つ。
// ここでは plugin が provider そのもの(同一参照)を公開していることだけ確認する。
describe('youtubeEmbedMcpSupport.linkEmbedProvider', () => {
  it('exposes the youtube embed provider for the registry to compose', () => {
    expect(youtubeEmbedMcpSupport.linkEmbedProvider).toBe(youtubeEmbedProvider);
  });
});

describe('youtubeEmbedMcpSupport.extractMediaIDs', () => {
  it('never reports media ids (embed only references YouTube URLs)', () => {
    expect(youtubeEmbedMcpSupport.extractMediaIDs(`intro\n\n${URL_HTTPS}`)).toEqual([]);
  });
});

describe('youtubeEmbedMcpSupport.syntaxHelp', () => {
  it('documents the standalone link syntax with accepted URL shapes', () => {
    expect(youtubeEmbedMcpSupport.syntaxHelp).toContain('[キャプション](URL)');
    expect(youtubeEmbedMcpSupport.syntaxHelp).toContain('watch?v=');
    expect(youtubeEmbedMcpSupport.syntaxHelp).toContain('youtu.be');
    expect(youtubeEmbedMcpSupport.syntaxHelp).toContain('/embed/');
  });

  it('explains the emphasis escape hatch for URLs containing _ / *', () => {
    expect(youtubeEmbedMcpSupport.syntaxHelp).toContain('\\_');
    expect(youtubeEmbedMcpSupport.syntaxHelp).toContain('強調');
  });

  it('notes that inline links stay links', () => {
    expect(youtubeEmbedMcpSupport.syntaxHelp).toContain('インライン');
  });
});
