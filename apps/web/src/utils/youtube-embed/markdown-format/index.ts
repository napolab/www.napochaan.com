import { escapeEmphasis, needsEmphasisEscape } from '@utils/lexical/emphasis';

// youtube-embed の公開 Markdown 構文(標準リンク形式)の export 側 formatter。
// block field → 単独行の URL / [caption](URL)。web では llms.txt / .md の
// renderYouTubeEmbed(src/utils/lexical/to-markdown)が使う。
//
// cms 側の同名 module(apps/cms/src/blocks/youtube-embed/markdown-format)が MCP の
// jsx.export と往復(unescapeLinkCaption)を担う正本で、この module はその複製。
// 出力が 1:1 で一致することは youtube-embed-sync.test.ts が両方を import して固定する。
//
// caption の [ ] は CommonMark として正しく \[ \] にエスケープし、_ / * / ` / ~ は「常に」
// \_ / \* / \` / \~ にエスケープする(リンクテキストも書式に食われて記号が消えるため)。
const escapeCaption = (caption: string): string => escapeEmphasis(caption.replace(/([[\]])/g, '\\$1'));

// caption なしで書き出す URL。書式として分割されうる形、または区切りの直前に文字どおりの \ が
// ある形(@utils/lexical/emphasis の needsEmphasisEscape)は _ / * / ` / ~ をエスケープする。
// [caption](URL) のリンク先は分割されないのでそのまま。
const bareURLOf = (url: string): string => (needsEmphasisEscape(url) ? escapeEmphasis(url) : url);

// block field → 公開 Markdown(単独行)。caption 空なら素の URL、あれば [caption](URL)。
// url は前後の空白を落としてから書き出す([caption](URL ) はリンクとして読まれない)。
export const formatYouTubeEmbedMarkdown = (url: string, caption: string): string => {
  const trimmedURL = url.trim();
  if (caption === '') return bareURLOf(trimmedURL);

  return `[${escapeCaption(caption)}](${trimmedURL})`;
};
