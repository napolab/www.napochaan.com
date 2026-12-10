import { escapeEmphasis, needsEmphasisEscape } from '@utils/lexical/emphasis';

// x-embed の公開 Markdown 構文(標準リンク形式)の export 側 formatter。
// block field → 単独行の URL / [caption](URL)。youtube-embed/markdown-format と同型で、
// import 方向(リンク行 → block)は convertMarkdownToLexical 後の汎用 lexical tree 変換
// (@utils/lexical/link-embed + ../embed-provider)が担う。
//
// caption の [ ] は CommonMark として正しく \[ \] にエスケープして出力する。MCP 往復での
// 復元(アンエスケープ)は汎用層の unescapeLinkCaption(@utils/lexical/link-embed)が行う
// (詳細と既知の限界は youtube-embed/markdown-format を参照)。
// caption の _ / * / ` / ~ は youtube-embed と同じく「常に」エスケープする(リンクテキストは
// text format transformer に食われ、記号が黙って消えるため。importer がエスケープを文字どおりに
// 戻すので往復で caption は変わらない — 実測)。
const escapeCaption = (caption: string): string => escapeEmphasis(caption.replace(/([[\]])/g, '\\$1'));

// caption なしで書き出す URL。lexical の text format transformer に分割されうる形
// (@utils/lexical/emphasis — 実測で https://x.com/_a_/status/1 や ?t=_x_ / ?t=a~~b~~ は
// 複数 text node に分割され埋め込みが壊れる)と、区切りの直前に文字どおりの \ がある形
// (needsEmphasisEscape)は _ / * / ` / ~ をエスケープする。importer が
// 文字どおりに戻すので、screen name も query も含めて URL は 1 文字も変わらずに往復する。
// [caption](URL) の括弧内(リンク先)は分割されないのでエスケープしない。
const bareURLOf = (url: string): string => (needsEmphasisEscape(url) ? escapeEmphasis(url) : url);

// block field → 公開 Markdown(単独行)。caption 空なら素の URL、あれば [caption](URL)。
// url は前後の空白を落としてから書き出す — [caption](URL ) は link として import されず、
// 埋め込みが黙って失われる(実測)。
export const formatXEmbedMarkdown = (url: string, caption: string): string => {
  const trimmedURL = url.trim();
  if (caption === '') return bareURLOf(trimmedURL);

  return `[${escapeCaption(caption)}](${trimmedURL})`;
};
