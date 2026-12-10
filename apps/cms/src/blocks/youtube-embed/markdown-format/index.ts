import { escapeEmphasis, needsEmphasisEscape } from '@utils/lexical/emphasis';

// youtube-embed の公開 Markdown 構文(標準リンク形式)の export 側 formatter。
// block field → 単独行の URL / [caption](URL)。
// jsx.export(src/blocks/youtube-embed/index.ts)と llms.txt の
// renderYouTubeEmbed(src/utils/lexical/to-markdown)の両方がこれを使う。
//
// import 方向(リンク行 → block)は Markdown 文字列の前処理ではなく、
// convertMarkdownToLexical 後の汎用 lexical tree 変換(@utils/lexical/link-embed +
// ../embed-provider)が担う。
//
// caption の [ ] は CommonMark として正しく \[ \] にエスケープして出力する
// (llms.txt など外部の Markdown 消費者向け)。ただし lexical の Markdown importer
// (link transformer の importRegExp)は \[ \] のバックスラッシュを解釈せず文字通り残すため、
// MCP 往復での復元(アンエスケープ)は汎用層の unescapeLinkCaption
// (@utils/lexical/link-embed)が行う — このエスケープと 1:1 の逆変換で、往復は
// markdown-format.test.ts と ../embed-provider/embed-provider.test.ts が固定する
// (実測: \] はリンクテキストに素通しされ、\[ は import regex の [^[]+ が
// [ を許さないためリンクとして解釈されない)。
//
// caption の _ / * / ` / ~ は「常に」\_ / \* / \` / \~ にエスケープする。リンクテキストも
// text format transformer に食われ、対になる記号が黙って消える([@_napo_ の VJ](URL) →
// caption "@napo の VJ" — 実測)。importer はリンクテキスト内のこれらのエスケープを文字どおりに
// 戻すので、エスケープすれば get_post → update_post の往復で caption は 1 文字も変わらない。
// 判定(@utils/lexical/emphasis の isEmphasisProne)に頼らず常にエスケープするのは、可逆性を
// 保守的なヒューリスティックの正しさに依存させないため(判定は write 側の拒否にだけ使う)。
const escapeCaption = (caption: string): string => escapeEmphasis(caption.replace(/([[\]])/g, '\\$1'));

// caption なしで書き出す URL。lexical の text format transformer に分割されうる形、または
// 区切りの直前に文字どおりの \ がある形(@utils/lexical/emphasis の needsEmphasisEscape)は
// _ / * / ` / ~ をエスケープする — importer が文字どおりに戻すので get_post → update_post の
// 往復で URL は変わらない(実測)。[caption](URL) の括弧内
// (リンク先)は分割されないのでエスケープしない。
const bareURLOf = (url: string): string => (needsEmphasisEscape(url) ? escapeEmphasis(url) : url);

// block field → 公開 Markdown(単独行)。caption 空なら素の URL、あれば [caption](URL)。
// url は前後の空白を落としてから書き出す — [caption](URL ) は link として import されず、
// 埋め込みが黙って失われる(実測)。
export const formatYouTubeEmbedMarkdown = (url: string, caption: string): string => {
  const trimmedURL = url.trim();
  if (caption === '') return bareURLOf(trimmedURL);

  return `[${escapeCaption(caption)}](${trimmedURL})`;
};
