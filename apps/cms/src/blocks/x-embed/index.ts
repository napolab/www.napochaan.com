import { formatXEmbedMarkdown } from './markdown-format';
import { parseXPostURL } from './parse-url';

import type { Block, BlockJSX } from 'payload';

// Markdown との対応は youtube-embed と同じ非対称構成:
//   - export(Lexical → Markdown)は下の jsx.export が公開リンク形式
//     (./markdown-format の formatXEmbedMarkdown)を書き出す。
//   - import(Markdown → Lexical)はこの block 定義では行わない。公開構文は標準
//     Markdown リンク行なので convertMarkdownToLexical には通常の paragraph として
//     入り、MCP write path が変換直後に lexical tree を走査して block node へ
//     置き換える(汎用 transform @utils/lexical/link-embed + ./embed-provider)。
// BlockJSX 型は import を必須にしているため、意図的に dead なスタブを置く:
// customStartRegex /^(?!)/ はどの行にもマッチせず、万一呼ばれても import は false を返す。
const xLinkConverter: BlockJSX = {
  // (?!) は常に失敗する先読み — この block は Markdown import に参加しない。
  customStartRegex: /^(?!)/,
  export: ({ fields }) => {
    const url = typeof fields.url === 'string' ? fields.url : '';
    const caption = typeof fields.caption === 'string' ? fields.caption : '';

    return formatXEmbedMarkdown(url, caption);
  },
  import: () => false,
};

// X(旧 Twitter)のポスト(動画付きを含む)を埋め込む rich-text block。
// URL のみ必須、caption は任意。表示は apps/web 側の converter が担う。
export const XEmbed = {
  slug: 'x-embed',
  labels: { singular: 'X 埋め込み', plural: 'X 埋め込み' },
  jsx: xLinkConverter,
  fields: [
    {
      name: 'url',
      label: 'X ポスト URL',
      type: 'text',
      required: true,
      admin: {
        description: 'https://x.com/<ユーザー名>/status/<ID> / https://twitter.com/<ユーザー名>/status/<ID> / https://x.com/i/status/<ID> を受け付けます。',
      },
      validate: (value: string | null | undefined, _options: unknown): true | string => {
        if (typeof value !== 'string' || value === '') return 'X ポスト URL は必須です。';
        if (parseXPostURL(value) === undefined) return 'X のポスト URL として解釈できません(https://x.com/<ユーザー名>/status/<ID> などの形式)。';

        return true;
      },
    },
    {
      name: 'caption',
      label: 'キャプション',
      type: 'text',
    },
  ],
} satisfies Block;
