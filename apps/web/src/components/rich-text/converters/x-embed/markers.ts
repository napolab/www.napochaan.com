// DOM markers shared by the server markup (./index.tsx) and the framework-free
// `<x-embed>` driver (./element.ts). Kept in their own module so the element never
// imports the React side (react-aria Link) just to read a selector.

// The box widgets.js mounts the post into; it initially holds the fallback link.
export const X_EMBED_TARGET_ATTRIBUTE = 'data-x-embed-target';

// The fallback link card (hidden once the widget is ready).
export const X_EMBED_FALLBACK_ATTRIBUTE = 'data-x-embed-fallback';

// Set on the <figure> by the element: `ready` (widget mounted, fallback hidden) or
// `error` (widgets.js failed, or the post is deleted / protected — fallback stays).
export type XEmbedState = 'ready' | 'error';
