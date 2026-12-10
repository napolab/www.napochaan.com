import { err, ok } from 'neverthrow';

import { parseXPostURL } from '../parse-url';

import type { LinkEmbedProvider } from '@utils/lexical/link-embed';

// x-embed の link-embed provider(prefix-match-processor 形式)。
// 汎用 transform(@utils/lexical/link-embed)が抽出した StandaloneLink を受け取り、
// URL が X ポストとして解釈できれば ok(block fields)、できなければ err(link) を
// 返して次の provider に委ねる(素通し — 拒否ではない)。
//
// field の意味論は youtube-embed/embed-provider と同一:
//   - url は書かれたまま格納する(正規化しない — admin 側 validate と同じ受理集合)。
//   - caption が空('')のときは key ごと省略する。
// id はここでは採番しない — 汎用層が generateID で被せる。
export const xEmbedProvider = {
  run(link) {
    if (parseXPostURL(link.url) === undefined) return err(link);
    if (link.caption === '') return ok({ blockType: 'x-embed', url: link.url });

    return ok({ blockType: 'x-embed', url: link.url, caption: link.caption });
  },
} satisfies LinkEmbedProvider;
