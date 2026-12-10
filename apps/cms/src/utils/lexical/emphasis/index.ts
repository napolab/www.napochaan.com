// Markdown 1 行のテキスト(単独行の埋め込み URL や [caption](URL) の caption)が lexical の
// Markdown importer の text format transformer(italic / bold / strikethrough / inline code)に
// 食われるかの判定と、食われない形へのエスケープ。block 非依存で、youtube-embed / x-embed の
// export(markdown-format)と write 側の検証(mcp-support)が共有する。
//
// 実測(実 convertMarkdownToLexical + blogEditorFeatures):
//   - https://youtu.be/_abcdefghi_ や ?t=_x_ / ?t=*x* / ?t=a~~b~~ / ?t=a`b` は「URL 前半 +
//     書式付きテキスト + 後半」の複数 text node に分割され、link-embed transform が単一 URL
//     として拾えず URL ごと壊れる。[a ~~b~~ c](URL) などリンクテキスト側も同じく書式に
//     食われ、caption から記号が黙って消える(a b c)。
//   - _ / * が 1 つだけなら対になる相手がいないので分割されない(_abcdefghij など)。
//     語中の _ だけ(a_b_cdefghi)も intraword: false の italic/bold は発火しない。
//     ~ が 1 つ(a~b)、` が 1 つ(a`b)も分割されない。^x^ / ==x== は書式にならない。
//   - エスケープの解釈(payload 同梱の @lexical/markdown の MarkdownImport.js /
//     importTextTransformers.js を精読 + 実測)は開始と終了で非対称:
//       開始区切り: 直前にバックスラッシュが 1 つでもあれば開始にならない。
//       終了区切り: 直前が \ でなければ終了。直前が \\(2 つ以上)でも終了になる
//                  (正規表現 ((?<!\\)|(?<=\\\\))(tag))。…&t=_x\\_ は分割される。
//     書式の適用後、importer は textContent.replace(/\\([*_`~])/g, '$1') で \_ / \* / \` / \~ を
//     文字どおりの記号に戻す(素の行でもリンクテキスト内でも)。\\ 自体はエスケープとして
//     扱われない(\\_ は \_ になり、\- や \\ はそのまま残る)。
// 判定は lexical の規則を完全には再現せず、保守的に倒す。区切り記号ごとに
//   - 直前のバックスラッシュがちょうど 1 つの区切りは数えない(開始にも終了にもならない)
//   - 直前にバックスラッシュの無い区切り(開始になりうる)が 1 つ以上あり、数える区切りが
//     2 つ以上ある
// とき対になりうるとみなす。_ はさらに、数える区切りの 1 つ以上が語境界(英数字以外 or
// 行頭/行末)に接しているときだけ(intraword: false)。~ は実測では a~b~c が残るが ~~ との
// 区別をせず、2 つ以上で true にする。保守側の誤検知は write の拒否(エスケープを案内)に
// なるだけで、黙って壊れはしない(markdown.integration.test.ts の soundness matrix が本物の
// editorConfig で固定する)。escapeEmphasis の出力はすべての区切りの直前にバックスラッシュが
// 付き、開始になりうる区切りが残らないので、常に false になる。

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
