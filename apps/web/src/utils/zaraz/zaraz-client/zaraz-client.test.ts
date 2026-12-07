import { describe, expect, it, vi } from 'vitest';

import { zarazSet, zarazTrack } from './index';

describe('zaraz client guards', () => {
  it('does nothing and does not throw when zaraz is absent', () => {
    expect(() => zarazSet({}, 'k', 'v')).not.toThrow();
    expect(() => zarazTrack({}, 'e', { a: 1 })).not.toThrow();
  });

  it('does nothing when zaraz exists without the method', () => {
    expect(() => zarazSet({ zaraz: {} }, 'k', 'v')).not.toThrow();
  });

  it('sets with page scope', () => {
    const set = vi.fn();
    zarazSet({ zaraz: { set } }, 'content_type', 'home');
    expect(set).toHaveBeenCalledWith('content_type', 'home', { scope: 'page' });
  });

  it('tracks with properties', () => {
    const track = vi.fn();
    zarazTrack({ zaraz: { track } }, 'page_not_found', { page_path: '/x' });
    expect(track).toHaveBeenCalledWith('page_not_found', { page_path: '/x' });
  });

  it('swallows errors thrown by zaraz', () => {
    const boom = () => {
      throw new Error('blocked');
    };
    expect(() => zarazSet({ zaraz: { set: boom } }, 'k', 'v')).not.toThrow();
    expect(() => zarazTrack({ zaraz: { track: boom } }, 'e', {})).not.toThrow();
  });
});
