// Markdown 1 行のテキスト(単独行の埋め込み URL や [caption](URL) の caption)が Markdown の
// 書式(italic / bold / strikethrough / inline code)として分割されるかの判定と、分割されない
// 形へのエスケープ。web では llms.txt / .md の書き出し(youtube-embed / x-embed の
// markdown-format)が使う。
//
// cms 側の同名 module(apps/cms/src/utils/lexical/emphasis)が正本で、判定根拠(lexical
// importer の精読と実測 — 開始/終了区切りのエスケープ解釈が非対称なこと等)もそちらに書いてある。
// この module はその複製で、判定と出力が 1:1 で一致することは emphasis-sync.test.ts が両方を
// import して固定する。\_ / \* / \` / \~ は CommonMark としても正しいバックスラッシュエスケープ
// (直前に文字どおりの \ があった区切りの \\_ だけは lexical 専用の往復表現)。
//
// 要約: 直前のバックスラッシュがちょうど 1 つの区切りは数えず、直前にバックスラッシュの無い区切りが
// 1 つ以上あって数える区切りが 2 つ以上なら対になりうる(_ は語境界に接するものがあるときだけ)。

const DELIMITERS: readonly string[] = ['_', '*', '`', '~'];

// 区切り 1 つの位置と、その直前に連続するバックスラッシュの数。
type DelimiterOccurrence = { index: number; backslashes: number };

const backslashesBefore = (text: string, index: number): number => {
  const preceding = text.slice(0, index);

  return preceding.length - preceding.replace(/\\+$/, '').length;
};

const occurrencesOf = (text: string, delimiter: string): DelimiterOccurrence[] =>
  [...text]
    .map((char, index) => ({ char, index }))
    .filter(({ char }) => char === delimiter)
    .map(({ index }) => ({ index, backslashes: backslashesBefore(text, index) }));

const isAlphanumeric = (char: string | undefined): boolean => char !== undefined && /^[A-Za-z0-9]$/.test(char);

// 前後どちらかが英数字以外(行頭/行末を含む)。
const touchesWordBoundary = (text: string, index: number): boolean => !isAlphanumeric(text[index - 1]) || !isAlphanumeric(text[index + 1]);

const isPairable = (text: string, delimiter: string): boolean => {
  const counted = occurrencesOf(text, delimiter).filter(({ backslashes }) => backslashes !== 1);
  if (counted.length < 2) return false;
  if (!counted.some(({ backslashes }) => backslashes === 0)) return false;
  if (delimiter !== '_') return true;

  return counted.some(({ index }) => touchesWordBoundary(text, index));
};

export const isEmphasisProne = (text: string): boolean => DELIMITERS.some((delimiter) => isPairable(text, delimiter));

// _ / * / ` / ~ をすべて \_ / \* / \` / \~ にする(CommonMark としても正しいエスケープ。ただし
// 直前に文字どおりの \ があった区切りの \\_ は lexical では往復するが、CommonMark では \\ + _ と読まれる)。
export const escapeEmphasis = (text: string): string => text.replace(/[_*`~]/g, '\\$&');

// importer の復元と同じ置換(\\([*_`~]) → $1、左から 1 パス)。escapeEmphasis の逆でもある。
// \\ 自体は戻さないので \\_ は \_ になる(importer と同じ)。
export const unescapeEmphasis = (text: string): string => text.replace(/\\([_*`~])/g, '$1');

// 書き出したテキストを importer が文字どおりに読み戻すために、エスケープが要るか。
// 対になりうる区切りがある(isEmphasisProne)か、importer の復元で変わってしまう
// (区切りの直前に文字どおりのバックスラッシュがある — 例 \_ はそのままだと _ に戻される)とき。
export const needsEmphasisEscape = (text: string): boolean => isEmphasisProne(text) || unescapeEmphasis(text) !== text;
