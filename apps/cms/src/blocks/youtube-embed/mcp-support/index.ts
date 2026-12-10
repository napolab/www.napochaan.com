import { fenceOpeningLines, splitCodeFences } from '@lib/mcp/markdown/code-fences';

import { youtubeEmbedProvider } from '../embed-provider';
import { isEmphasisProne, unescapeEmphasis } from '../emphasis';
import { parseYouTubeVideoID } from '../parse-url';

import type { McpBlockSupport } from '@lib/mcp/markdown/block-support';

// LLM 向けの構文説明。tool の bodyMarkdown 説明に集約される。
// youtube-embed の公開構文は標準 Markdown リンク行のみ(独自フェンスは公開しない)。
const syntaxHelp = [
  'YouTube 動画の埋め込み(標準 Markdown リンク構文):',
  '前後を空行にした単独行に YouTube 動画 URL だけを書くと埋め込みになる。',
  '[キャプション](URL) 形式ならキャプション付き埋め込み。',
  'URL は https の watch?v= / youtu.be / /embed/ のいずれか(11 文字の動画 ID)。',
  '文中のインラインリンクは通常のリンクのまま埋め込みにならない。',
  '注意: 素の URL 行に対になる _ や *(例: 動画 ID _abcdefghi_、?t=_x_)があると強調として解釈されて壊れるため拒否される。',
  'その場合は \\_ / \\* とエスケープする(例: https://youtu.be/\\_abcdefghi\\_)か、[キャプション](URL) で書く。例:',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  '',
  '[ライブ映像](https://youtu.be/dQw4w9WgXcQ)',
].join('\n');

// 廃止済みの旧内部フェンス構文の開始行。どの block plugin もこのフェンスを取り込まなく
// なった結果、素通しすると Code block の customStartRegex ```(\w+)? が行頭に部分一致して
// 「language: "youtube"(select 未対応)+ code 先頭に "-embed" が混入」という silent
// 破壊 + 不親切な Payload ValidationError になる(実測)。mcp-write-strict の方針どおり、
// Payload に届く前に回復指示つきで明示的に拒否する。
const LEGACY_FENCE_OPEN = /^```youtube-embed\s*$/;

const legacyFenceErrors = (markdown: string): string[] =>
  fenceOpeningLines(markdown)
    .filter((line) => LEGACY_FENCE_OPEN.test(line))
    .map(
      (line) =>
        `\`\`\`youtube-embed フェンス構文は廃止されました。YouTube 埋め込みは前後を空行にした単独行の URL、またはキャプション付きなら [キャプション](URL)(標準 Markdown リンク構文)で書いてください。該当行: ${line}`,
    );

// 単独行(trim 後の行全体)が YouTube URL かつ強調として分割されうる形なら違反。
// YouTube URL かどうかはエスケープを戻した形で判定する(\_ 入りの行も URL として見る)。
// エスケープ済みの区切りは isEmphasisProne が数えないので、export の出力は通る。
const isBrokenStandaloneURL = (line: string): boolean => {
  const trimmed = line.trim();

  return parseYouTubeVideoID(unescapeEmphasis(trimmed)) !== undefined && isEmphasisProne(trimmed);
};

const emphasisHintFor = (line: string): string =>
  `YouTube URL を単独行に書くと、URL 中の対になる _ / * が強調として解釈されて URL が壊れ、埋め込みになりません。_ / * を \\_ / \\* とエスケープする(例: https://youtu.be/\\_abcdefghi\\_)か、[キャプション](URL) 形式で書いてください。該当行: ${line}`;

// 単独行の emphasis-prone な URL は convertMarkdownToLexical の italic/bold transformer に
// 複数 text node へ分割され(実測)、link-embed transform が単一 URL として拾えず URL ごと
// 黙って壊れる。mcp-write-strict の方針どおり、Payload に届く前に回復指示つきで拒否する。
// ``` フェンス内は例示テキストなので走査しない(splitCodeFences の text セグメントだけ)。
const emphasisErrors = (markdown: string): string[] =>
  splitCodeFences(markdown)
    .filter((segment) => segment.kind === 'text')
    .flatMap((segment) => segment.text.split('\n'))
    .filter(isBrokenStandaloneURL)
    .map(emphasisHintFor);

const validateFences = (markdown: string): string[] => [...legacyFenceErrors(markdown), ...emphasisErrors(markdown)];

// MCP の markdown registry(src/lib/mcp/markdown)に登録する youtube-embed の plugin。
// linkEmbedProvider(../embed-provider)が公開リンク行 → block node の置き換えを担う —
// registry 側が全 block の provider を汎用 transform(@utils/lexical/link-embed)1 本に
// first-match 合成し、convertMarkdownToLexical 直後の tree に適用する。
// 埋め込みは URL しか参照しないため media id は列挙しない。
export const youtubeEmbedMcpSupport = {
  blockType: 'youtube-embed',
  syntaxHelp,
  validateFences,
  linkEmbedProvider: youtubeEmbedProvider,
  extractMediaIDs: (_markdown: string): number[] => [],
} satisfies McpBlockSupport;
