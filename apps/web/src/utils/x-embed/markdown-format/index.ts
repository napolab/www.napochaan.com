import { escapeEmphasis, needsEmphasisEscape } from '@utils/lexical/emphasis';

// x-embed の公開 Markdown 構文(標準リンク形式)の export 側 formatter。
// block field → 単独行の URL / [caption](URL)。web では llms.txt / .md の
// renderXEmbed(src/utils/lexical/to-markdown)が使う。
//
// cms 側の同名 module(apps/cms/src/blocks/x-embed/markdown-format)と同じ出力を持つ複製。
// 1:1 一致は x-embed-sync.test.ts で両方を import して固定する。
//
// caption の [ ] は CommonMark として正しく \[ \] にエスケープし、_ / * / ` / ~ は「常に」
// \_ / \* / \` / \~ にエスケープする(リンクテキストも書式に食われて記号が消えるため)。
const escapeCaption = (caption: string): string => escapeEmphasis(caption.replace(/([[\]])/g, '\\$1'));

// caption なしで書き出す URL。書式として分割されうる形(例: https://x.com/_a_/status/1)、
// または区切りの直前に文字どおりの \ がある形(@utils/lexical/emphasis の needsEmphasisEscape)は
// _ / * / ` / ~ をエスケープする。screen name も query も書かれたまま残す。
const bareURLOf = (url: string): string => (needsEmphasisEscape(url) ? escapeEmphasis(url) : url);

// block field → 公開 Markdown(単独行)。caption 空なら URL、あれば [caption](URL)。
// url は前後の空白を落としてから書き出す([caption](URL ) はリンクとして読まれない)。
export const formatXEmbedMarkdown = (url: string, caption: string): string => {
  const trimmedURL = url.trim();
  if (caption === '') return bareURLOf(trimmedURL);

  return `[${escapeCaption(caption)}](${trimmedURL})`;
};
