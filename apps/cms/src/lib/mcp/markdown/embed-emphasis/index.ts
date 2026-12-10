import { isEmphasisProne, unescapeEmphasis } from '@utils/lexical/emphasis';

import { splitCodeFences } from '../code-fences';

// 単独行の埋め込み構文(素の URL 行 / [caption](URL) 行)が lexical の Markdown importer の
// text format transformer に食われる形を write 側で拒否する、block 非依存の検証。
// youtube-embed / x-embed の mcp-support が「自分の URL か」と回復指示の文面だけ渡して使う。
//
//   - 素の URL 行: emphasis-prone な URL は複数 text node に分割され、link-embed transform が
//     単一 URL として拾えず URL ごと黙って壊れる(実測)。URL かどうかはエスケープを戻した形で
//     判定する(\_ 入りの行も URL として見る)。エスケープ済みの区切りは isEmphasisProne が
//     数えないので、export の出力(markdown-format)は通る。
//   - [caption](URL) 行: リンク先は分割されないが、caption の対になる記号は書式に食われて
//     黙って消える(実測: [@_napo_ の VJ](URL) → caption "@napo の VJ")。caption だけを見る。
// どちらも mcp-write-strict の方針どおり、Payload に届く前に回復指示つきで拒否する。
// ``` フェンス内は例示テキストなので走査しない(splitCodeFences の text セグメントだけ)。
// 前後に文字のある行はインライン(埋め込みにならない)なので対象外。

export type EmbedEmphasisRules = {
  // 自 block が埋め込みにする URL か(provider と同じ受理集合)。
  isEmbedURL: (url: string) => boolean;
  // 違反行(trim 前の原文)→ 回復指示。
  bareURLHint: (line: string) => string;
  captionHint: (line: string) => string;
};

// lexical の link transformer の importRegExp と同じ形: リンクテキストに [ を許さない
// ([a](x) [b](y) のような 2 リンク行を 1 つの caption と誤読しない)。リンク先の後ろの
// "title" も同じく許す — [@_napo_](URL "t") も埋め込みになり caption が食われる(実測)。
const STANDALONE_LINK = /^\[([^[]+)\]\(([^()\s]+)(?:\s"(?:[^"]*\\")*[^"]*"\s*)?\)$/;

const textLinesOf = (markdown: string): string[] =>
  splitCodeFences(markdown)
    .filter((segment) => segment.kind === 'text')
    .flatMap((segment) => segment.text.split('\n'));

const isProneBareURLLine = (isEmbedURL: EmbedEmphasisRules['isEmbedURL'], line: string): boolean => {
  const trimmed = line.trim();

  return isEmbedURL(unescapeEmphasis(trimmed)) && isEmphasisProne(trimmed);
};

const isProneCaptionLine = (isEmbedURL: EmbedEmphasisRules['isEmbedURL'], line: string): boolean => {
  const match = STANDALONE_LINK.exec(line.trim());
  if (match === null) return false;
  const [, caption = '', url = ''] = match;

  return isEmbedURL(unescapeEmphasis(url)) && isEmphasisProne(caption);
};

const errorsForLine = (rules: EmbedEmphasisRules, line: string): string[] => {
  if (isProneBareURLLine(rules.isEmbedURL, line)) return [rules.bareURLHint(line)];
  if (isProneCaptionLine(rules.isEmbedURL, line)) return [rules.captionHint(line)];

  return [];
};

export const createEmbedEmphasisValidator =
  (rules: EmbedEmphasisRules) =>
  (markdown: string): string[] =>
    textLinesOf(markdown).flatMap((line) => errorsForLine(rules, line));
