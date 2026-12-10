import { parseXPostURL } from '../parse-url';

// x-embed の公開 Markdown 構文(標準リンク形式)の export 側 formatter。
// block field → 単独行の URL / [caption](URL)。youtube-embed/markdown-format と同型で、
// import 方向(リンク行 → block)は convertMarkdownToLexical 後の汎用 lexical tree 変換
// (@utils/lexical/link-embed + ../embed-provider)が担う。
//
// caption の [ ] は CommonMark として正しく \[ \] にエスケープして出力する。MCP 往復での
// 復元(アンエスケープ)は汎用層の unescapeLinkCaption(@utils/lexical/link-embed)が行う
// (詳細と既知の限界は youtube-embed/markdown-format を参照)。

const escapeCaption = (caption: string): string => caption.replace(/([[\]])/g, '\\$1');

// 単独行の URL が lexical の italic/bold transformer に食われる形か。実測
// (実 convertMarkdownToLexical + blogEditorFeatures)で https://x.com/_a_/status/1 や
// __ab__ / *ab* / ?t=_x_ は「https://x.com/ + 書式付き a + /status/1」の 3 text node に
// 分割され、link-embed transform が単一 URL として見られず URL ごと壊れる。
// _na_po_ や a_b のように偶然残る形もあるが、判定は単純・保守的に倒す:
// '*' を含むか、英数字以外(または行頭/行末)に隣接する '_' を含めば true。
// [caption](URL) の括弧内(リンク先)は分割されない(実測)— 壊れるのはリンクテキスト側だけ。
export const isEmphasisProne = (url: string): boolean => /\*/.test(url) || /(^|[^A-Za-z0-9])_|_([^A-Za-z0-9]|$)/.test(url);

// caption なしで書き出す URL。emphasis-prone かつ X ポストとして解釈できるときは
// 正準形 https://x.com/i/status/<ID> に正規化する(read-path 正規化 — mcp-write-strict)。
// そのまま出すと get_post → update_post の往復で埋め込みが黙って失われるため。
// screen name と query は落ちるが、埋め込み先のポストは同一。
const bareURLOf = (url: string): string => {
  if (!isEmphasisProne(url)) return url;
  const ref = parseXPostURL(url);
  if (ref === undefined) return url;

  return `https://x.com/i/status/${ref.statusID}`;
};

// block field → 公開 Markdown(単独行)。caption 空なら素の URL、あれば [caption](URL)。
export const formatXEmbedMarkdown = (url: string, caption: string): string => {
  if (caption === '') return bareURLOf(url);

  return `[${escapeCaption(caption)}](${url})`;
};
