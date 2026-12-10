import { splitCodeFences } from '@lib/mcp/markdown/code-fences';

import { xEmbedProvider } from '../embed-provider';
import { isEmphasisProne } from '../markdown-format';
import { parseXPostURL } from '../parse-url';

import type { McpBlockSupport } from '@lib/mcp/markdown/block-support';

// LLM 向けの構文説明。tool の bodyMarkdown 説明に集約される。
// x-embed の公開構文は youtube-embed と同じく標準 Markdown リンク行のみ。
const syntaxHelp = [
  'X(旧 Twitter)ポストの埋め込み(標準 Markdown リンク構文。動画付きポストも可):',
  '前後を空行にした単独行に https://x.com/<user>/status/<ID>(twitter.com も可)の URL だけを書くと埋め込みになる。',
  '[キャプション](URL) 形式ならキャプション付き埋め込み。',
  '文中のインラインリンクは通常のリンクのまま埋め込みにならない。',
  '注意: 素の URL 行に語境界の _ や * が含まれる(例: ユーザー名 _foo_)と強調として解釈されて壊れるため拒否される。',
  'その場合は [キャプション](URL) か https://x.com/i/status/<ID> で書く。例:',
  'https://x.com/naporitan/status/1234567890123456789',
  '',
  '[VJ 映像](https://x.com/naporitan/status/1234567890123456789)',
  '',
  'https://x.com/i/status/1234567890123456789',
].join('\n');

// 単独行(trim 後の行全体)が X ポスト URL かつ emphasis-prone なら違反。
// 前後に文字のある行はインラインリンクなので対象外(埋め込みにならない)。
const isBrokenStandaloneURL = (line: string): boolean => {
  const trimmed = line.trim();

  return parseXPostURL(trimmed) !== undefined && isEmphasisProne(trimmed);
};

const hintFor = (line: string): string =>
  `X ポスト URL を単独行に書くと、URL 中の _ / * が強調として解釈されて URL が壊れ、埋め込みになりません。[キャプション](URL) 形式か、https://x.com/i/status/<ID> 形式で書いてください。該当行: ${line}`;

// 単独行の emphasis-prone な X URL は convertMarkdownToLexical の italic/bold transformer に
// 3 text node へ分割され(実測)、link-embed transform が単一 URL として拾えず URL ごと
// 黙って壊れる。mcp-write-strict の方針どおり、Payload に届く前に回復指示つきで拒否する。
// ``` フェンス内は例示テキストなので走査しない(splitCodeFences の text セグメントだけ)。
const validateFences = (markdown: string): string[] =>
  splitCodeFences(markdown)
    .filter((segment) => segment.kind === 'text')
    .flatMap((segment) => segment.text.split('\n'))
    .filter(isBrokenStandaloneURL)
    .map(hintFor);

// MCP の markdown registry(src/lib/mcp/markdown)に登録する x-embed の plugin。
// linkEmbedProvider(../embed-provider)が公開リンク行 → block node の置き換えを担う。
// 埋め込みは URL しか参照しないため media id は列挙しない。
export const xEmbedMcpSupport = {
  blockType: 'x-embed',
  syntaxHelp,
  validateFences,
  linkEmbedProvider: xEmbedProvider,
  extractMediaIDs: (_markdown: string): number[] => [],
} satisfies McpBlockSupport;
