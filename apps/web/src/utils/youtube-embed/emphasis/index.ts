// 単独行の YouTube URL が Markdown の強調(italic/bold)として分割されるかの判定と、
// 分割されない形へのエスケープ。web では llms.txt / .md の書き出し(../markdown-format)が使う。
//
// cms 側の同名 module(apps/cms/src/blocks/youtube-embed/emphasis)が正本で、判定根拠
// (lexical importer の実測)もそちらに書いてある。この module はその複製で、判定と
// 出力が 1:1 で一致することは youtube-embed-sync.test.ts が両方を import して固定する。
// \_ / \* は CommonMark としても正しいバックスラッシュエスケープ。

const ESCAPED_DELIMITER = /\\[_*]/g;
const BOUNDARY_UNDERSCORE = /(^|[^A-Za-z0-9])_|_([^A-Za-z0-9]|$)/;

const countOf = (text: string, char: string): number => text.split(char).length - 1;

// 対になりうる区切りが 2 つ以上あり、_ はうち 1 つ以上が語境界に接していれば true(保守的)。
// エスケープ済みの \_ / \* は区切りとして数えない。
export const isEmphasisProne = (text: string): boolean => {
  const bare = text.replace(ESCAPED_DELIMITER, '-');
  if (countOf(bare, '*') >= 2) return true;

  return countOf(bare, '_') >= 2 && BOUNDARY_UNDERSCORE.test(bare);
};

// _ / * をすべて \_ / \* にする。
export const escapeEmphasis = (text: string): string => text.replace(/[_*]/g, '\\$&');
