// Runs `fn` once the page has finished loading AND the main thread is idle, so the
// band's rAF loop never competes with LCP / TBT. Returns the cancel (safe after fire).
// Once the load event has passed (a ClientRouter navigation, a late upgrade) it only
// waits for idle. requestIdleCallback is missing on Safari: fall back to a short timer.
const FALLBACK_DELAY_MS = 200;
const IDLE_TIMEOUT_MS = 2000;

const whenIdle = (fn: () => void): (() => void) => {
  if (typeof requestIdleCallback === 'function') {
    const handle = requestIdleCallback(fn, { timeout: IDLE_TIMEOUT_MS });
    return () => cancelIdleCallback(handle);
  }
  const timer = setTimeout(fn, FALLBACK_DELAY_MS);
  return () => clearTimeout(timer);
};

export const whenIdleAfterLoad = (fn: () => void): (() => void) => {
  const state: { cancelIdle: (() => void) | undefined; cancelled: boolean } = {
    cancelIdle: undefined,
    cancelled: false,
  };
  const start = () => {
    if (state.cancelled) return;
    state.cancelIdle = whenIdle(fn);
  };

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });

  return () => {
    state.cancelled = true;
    window.removeEventListener('load', start);
    state.cancelIdle?.();
  };
};
