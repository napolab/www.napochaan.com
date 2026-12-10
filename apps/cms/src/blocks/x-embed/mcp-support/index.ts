import { createEmbedEmphasisValidator } from '@lib/mcp/markdown/embed-emphasis';

import { xEmbedProvider } from '../embed-provider';
import { parseXPostURL } from '../parse-url';

import type { McpBlockSupport } from '@lib/mcp/markdown/block-support';

// LLM 向けの構文説明。tool の bodyMarkdown 説明に集約される。
// x-embed の公開構文は youtube-embed と同じく標準 Markdown リンク行のみ。
const syntaxHelp = [
  'X(旧 Twitter)ポストの埋め込み(標準 Markdown リンク構文。動画付きポストも可):',
  '前後を空行にした単独行に https://x.com/<user>/status/<ID>(twitter.com も可)の URL だけを書くと埋め込みになる。',
  '[キャプション](URL) 形式ならキャプション付き埋め込み。',
  '文中のインラインリンクは通常のリンクのまま埋め込みにならない。',
  '注意: 素の URL 行に対になる _ / * / ~ / `(例: ユーザー名 _foo_、?t=_x_)があると強調などの書式として解釈されて壊れるため拒否される。',
  'その場合は \\_ / \\* / \\` / \\~ とエスケープする(例: https://x.com/\\_foo\\_/status/<ID>)か、[キャプション](URL) で書く。',
  'キャプションに対になる _ / * / ~ / `(例: @_napo_)があると書式に食われて記号が消えるため拒否される。キャプション側も \\_ / \\* / \\` / \\~ とエスケープする(例: [@\\_napo\\_ の VJ](URL))。例:',
  'https://x.com/naporitan/status/1234567890123456789',
  '',
  '[VJ 映像](https://x.com/naporitan/status/1234567890123456789)',
].join('\n');

const ESCAPE_HINT = '_ / * / ` / ~ を \\_ / \\* / \\` / \\~ とエスケープ';

// 単独行の URL / [キャプション](URL) が書式として分割・消失する形(実測: https://x.com/_a_/status/1
// は 3 text node に分割、[@_napo_ の VJ](URL) は caption "@napo の VJ")を、mcp-write-strict の
// 方針どおり Payload に届く前に回復指示つきで拒否する(@lib/mcp/markdown/embed-emphasis)。
// X ポスト URL かどうかは provider と同じ parseXPostURL で判定する。
const validateFences = createEmbedEmphasisValidator({
  isEmbedURL: (url) => parseXPostURL(url) !== undefined,
  bareURLHint: (line) =>
    `X ポスト URL を単独行に書くと、URL 中の対になる _ / * / ~ / \` が強調などの書式として解釈されて URL が壊れ、埋め込みになりません。${ESCAPE_HINT}する(例: https://x.com/\\_foo\\_/status/<ID>)か、[キャプション](URL) 形式で書いてください。該当行: ${line}`,
  captionHint: (line) =>
    `X 埋め込みのキャプションに対になる _ / * / ~ / \` があると、書式として解釈されて記号が消えます。キャプション内の${ESCAPE_HINT}してください(例: [@\\_napo\\_ の VJ](URL))。該当行: ${line}`,
});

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
