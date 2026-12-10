// X(旧 Twitter)のポスト URL から statusID(と screen name)を抽出する。対応形式:
//   - https://x.com/<screenName>/status/<ID>
//   - https://x.com/i/status/<ID>(screen name なし)
//   - https://x.com/i/web/status/<ID>(screen name なし)
// host は x.com / twitter.com とその www. / mobile.。スキームは https のみ許可。
// query(?s=20&t=...)と hash は無視し、/photo/1 /video/1 などの後続 segment も許す。
//
// statusID は 1〜19 桁の数字を「文字列のまま」返す — tweet ID は Number の安全整数域
// (2^53)を超えるため parseInt すると下位桁が壊れる。
// apps/web/src/utils/x-embed/parse-url と同一挙動であること(web 側の sync test が
// 両方を import して共有 fixture で比較する — cross-module-sync-test)。

export type XPostRef = { statusID: string; screenName: string | undefined };

const ALLOWED_HOSTS: readonly string[] = ['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'];

const STATUS_ID = /^\d{1,19}$/;

const SCREEN_NAME = /^[A-Za-z0-9_]{1,15}$/;

// screen name なし形式の先頭 segment。'i' は screen name の正規表現にもマッチするため、
// 通常形式の判定ではこれを screen name として扱わない。
const HANDLELESS_PREFIX = 'i';

const isStatusID = (value: string | undefined): value is string => value !== undefined && STATUS_ID.test(value);

const isScreenName = (value: string | undefined): value is string => value !== undefined && value !== HANDLELESS_PREFIX && SCREEN_NAME.test(value);

// ['i', 'status', id, ...] / ['i', 'web', 'status', id, ...] → screen name なし。
const parseHandleless = (segments: readonly string[]): XPostRef | undefined => {
  const [prefix, second, third, fourth] = segments;
  if (prefix !== HANDLELESS_PREFIX) return undefined;
  if (second === 'status' && isStatusID(third)) return { statusID: third, screenName: undefined };
  if (second === 'web' && third === 'status' && isStatusID(fourth)) return { statusID: fourth, screenName: undefined };

  return undefined;
};

// [screenName, 'status', id, ...] → screen name あり。
const parseWithScreenName = (segments: readonly string[]): XPostRef | undefined => {
  const [screenName, status, id] = segments;
  if (!isScreenName(screenName)) return undefined;
  if (status !== 'status') return undefined;
  if (!isStatusID(id)) return undefined;

  return { statusID: id, screenName };
};

const parseSegments = (pathname: string): XPostRef | undefined => {
  const segments = pathname.split('/').filter((segment) => segment !== '');

  return parseHandleless(segments) ?? parseWithScreenName(segments);
};

export const parseXPostURL = (raw: string): XPostRef | undefined => {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:') return undefined;
    if (!ALLOWED_HOSTS.includes(url.hostname)) return undefined;

    return parseSegments(url.pathname);
  } catch {
    return undefined;
  }
};
