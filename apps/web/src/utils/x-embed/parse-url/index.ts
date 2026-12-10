// X (Twitter) のポスト URL から statusID と screenName を取り出す。対応形式:
//   - https://x.com/<screenName>/status/<id>(twitter.com / www. / mobile. も可)
//   - https://x.com/i/status/<id>
//   - https://x.com/i/web/status/<id>
// 末尾の /photo/1 や /video/1、query / hash は無視する。スキームは https のみ。
// statusID は 19 桁まであり Number の精度を超えるので、必ず文字列のまま扱う(parseInt しない)。
//
// cms 側(apps/cms/src/blocks/x-embed/parse-url — 書き込み時の validate)と同じ判定を持つ複製。
// 判定の 1:1 一致は sync テストで両方を import して固定する。

export type XPostRef = { statusID: string; screenName: string | undefined };

const STATUS_ID = /^\d{1,19}$/;

const SCREEN_NAME = /^[A-Za-z0-9_]{1,15}$/;

const ALLOWED_HOSTS: readonly string[] = ['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'];

const statusIDOf = (value: string | undefined): string | undefined => (value !== undefined && STATUS_ID.test(value) ? value : undefined);

// `/i/status/<id>` と `/i/web/status/<id>`(screenName を持たない形)。
// 'i' は SCREEN_NAME にも一致するので、通常形より先に判定する。
const anonymousIDSegment = (segments: readonly string[]): string | undefined => {
  const [first, second, third, fourth] = segments;
  if (first !== 'i') return undefined;
  if (second === 'status') return third;
  if (second === 'web' && third === 'status') return fourth;

  return undefined;
};

const parseAnonymous = (segments: readonly string[]): XPostRef | undefined => {
  const statusID = statusIDOf(anonymousIDSegment(segments));

  return statusID === undefined ? undefined : { statusID, screenName: undefined };
};

// `/<screenName>/status/<id>`。
const parseNamed = (segments: readonly string[]): XPostRef | undefined => {
  const [screenName, kind, id] = segments;
  if (screenName === undefined || screenName === 'i' || !SCREEN_NAME.test(screenName)) return undefined;
  if (kind !== 'status') return undefined;
  const statusID = statusIDOf(id);

  return statusID === undefined ? undefined : { statusID, screenName };
};

const parseURL = (raw: string): URL | undefined => {
  try {
    return new URL(raw);
  } catch {
    return undefined;
  }
};

export const parseXPostURL = (raw: string): XPostRef | undefined => {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const url = parseURL(trimmed);
  if (url === undefined) return undefined;
  if (url.protocol !== 'https:') return undefined;
  if (!ALLOWED_HOSTS.includes(url.hostname)) return undefined;
  const segments = url.pathname.split('/').filter((segment) => segment !== '');

  return parseAnonymous(segments) ?? parseNamed(segments);
};
