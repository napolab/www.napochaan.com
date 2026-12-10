// 単独行の YouTube URL が lexical の Markdown importer の italic/bold transformer に
// 食われるかの判定と、食われない形へのエスケープ。
//
// 実測(実 convertMarkdownToLexical + blogEditorFeatures):
//   - https://youtu.be/_abcdefghi_ や ?t=_x_ / ?t=*x* は「URL 前半 + 書式付きテキスト + 後半」の
//     複数 text node に分割され、link-embed transform が単一 URL として拾えず URL ごと壊れる。
//   - _ / * が 1 つだけなら対になる相手がいないので分割されない(_abcdefghij など)。
//     語中の _ だけ(a_b_cdefghi)も intraword: false の italic/bold は発火しない。
//   - \_ / \* は importer が文字どおりの _ / * に戻す(他の \x は戻さない)。
//     エスケープすれば URL を 1 文字も変えずに往復できる。
// 判定は lexical の規則を完全には再現せず、保守的に倒す: 対になりうる区切りが 2 つ以上あり、
// _ はうち 1 つ以上が語境界(英数字以外 or 行頭/行末)に接していれば true。
// 保守側の誤検知は write の拒否(エスケープを案内)になるだけで、黙って壊れはしない
// (markdown.integration.test.ts の soundness matrix が本物の editorConfig で固定する)。

// importer が文字どおりに戻すエスケープ。判定時は区切りでない記号に置き換えて数えない。
const ESCAPED_DELIMITER = /\\[_*]/g;
const BOUNDARY_UNDERSCORE = /(^|[^A-Za-z0-9])_|_([^A-Za-z0-9]|$)/;

const countOf = (text: string, char: string): number => text.split(char).length - 1;

export const isEmphasisProne = (text: string): boolean => {
  const bare = text.replace(ESCAPED_DELIMITER, '-');
  if (countOf(bare, '*') >= 2) return true;

  return countOf(bare, '_') >= 2 && BOUNDARY_UNDERSCORE.test(bare);
};

// _ / * をすべて \_ / \* にする(CommonMark としても正しいエスケープ)。
export const escapeEmphasis = (text: string): string => text.replace(/[_*]/g, '\\$&');

// escapeEmphasis の逆。importer と同じく \_ / \* だけを戻し、他の \x は残す。
export const unescapeEmphasis = (text: string): string => text.replace(ESCAPED_DELIMITER, (escaped) => escaped.slice(1));
