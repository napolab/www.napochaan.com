// x-embed の公開 Markdown 構文(標準リンク形式)の export 側 formatter。
// block field → 単独行の URL / [caption](URL)。web では llms.txt / .md の
// renderXEmbed(src/utils/lexical/to-markdown)が使う。
//
// cms 側の同名 module(apps/cms/src/blocks/x-embed/markdown-format)と同じ出力を持つ複製。
// 1:1 一致は sync テストで両方を import して固定する。
//
// caption の [ ] は CommonMark として正しく \[ \] にエスケープして出力する。
// caption が空のとき、素の URL 行に `*` や単語境界の `_` があると Markdown の importer が
// 強調(italic)として分割してしまう(例: https://x.com/_a_/status/1)。その場合は
// screenName を持たない正規形 https://x.com/i/status/<id> に置き換えて出力する。

import { parseXPostURL } from '../parse-url';

const escapeCaption = (caption: string): string => caption.replace(/([[\]])/g, '\\$1');

// URL を単独行で書くと強調記法として解釈されうるか。
export const isEmphasisProne = (url: string): boolean => /\*/.test(url) || /(^|[^A-Za-z0-9])_|_([^A-Za-z0-9]|$)/.test(url);

const bareURLLine = (url: string): string => {
  if (!isEmphasisProne(url)) return url;
  const post = parseXPostURL(url);

  return post === undefined ? url : `https://x.com/i/status/${post.statusID}`;
};

// block field → 公開 Markdown(単独行)。caption 空なら URL、あれば [caption](URL)。
export const formatXEmbedMarkdown = (url: string, caption: string): string => {
  if (caption === '') return bareURLLine(url);

  return `[${escapeCaption(caption)}](${url})`;
};
