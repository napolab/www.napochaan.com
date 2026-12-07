// Minimal surface of Cloudflare Zaraz's web API that this site uses. Zaraz is injected
// by the edge on production only; locally, on stg and behind blockers `window.zaraz`
// is undefined, so every call goes through these guards and never throws.
type ZarazSetOptions = { scope?: 'page' | 'session' | 'persist' };
type ZarazValue = string | number | boolean;

export type Zaraz = {
  set: (key: string, value: ZarazValue, options?: ZarazSetOptions) => unknown;
  track: (name: string, properties?: Record<string, ZarazValue>) => unknown;
};

export type ZarazHost = { zaraz?: Partial<Zaraz> };

export const zarazSet = (host: ZarazHost, key: string, value: ZarazValue): void => {
  const set = host.zaraz?.set;
  if (typeof set !== 'function') return;
  try {
    set.call(host.zaraz, key, value, { scope: 'page' });
  } catch {
    // Analytics must never break the page.
  }
};

export const zarazTrack = (host: ZarazHost, name: string, properties: Record<string, ZarazValue>): void => {
  const track = host.zaraz?.track;
  if (typeof track !== 'function') return;
  try {
    track.call(host.zaraz, name, properties);
  } catch {
    // Analytics must never break the page.
  }
};
