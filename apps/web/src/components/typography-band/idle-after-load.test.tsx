import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { whenIdleAfterLoad } from './idle-after-load';

const setReadyState = (state: DocumentReadyState) => {
  vi.spyOn(document, 'readyState', 'get').mockReturnValue(state);
};

describe('whenIdleAfterLoad', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('waits for the window load event, then for idle', () => {
    setReadyState('loading');
    const idle = vi.fn((cb: () => void) => {
      cb();
      return 1;
    });
    vi.stubGlobal('requestIdleCallback', idle);
    const fn = vi.fn();

    whenIdleAfterLoad(fn);
    expect(fn).not.toHaveBeenCalled();
    expect(idle).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('load'));
    expect(idle).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('only waits for idle once the page has already loaded', () => {
    setReadyState('complete');
    const idle = vi.fn(() => 1);
    vi.stubGlobal('requestIdleCallback', idle);

    whenIdleAfterLoad(vi.fn());

    expect(idle).toHaveBeenCalledTimes(1);
  });

  it('falls back to a ~200ms timer without requestIdleCallback', () => {
    setReadyState('complete');
    vi.stubGlobal('requestIdleCallback', undefined);
    const fn = vi.fn();

    whenIdleAfterLoad(fn);
    vi.advanceTimersByTime(199);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('never fires when cancelled before load', () => {
    setReadyState('loading');
    vi.stubGlobal('requestIdleCallback', undefined);
    const fn = vi.fn();

    const cancel = whenIdleAfterLoad(fn);
    cancel();
    window.dispatchEvent(new Event('load'));
    vi.advanceTimersByTime(1000);

    expect(fn).not.toHaveBeenCalled();
  });
});
