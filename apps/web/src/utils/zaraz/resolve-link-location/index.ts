// `link_location` sent to Zaraz: the nearest `data-link-location` region around the
// clicked element, or `other` when the link sits outside every tagged region.
export const LINK_LOCATION_ATTRIBUTE = 'data-link-location';
export const OTHER_LINK_LOCATION = 'other';

type ClosestCapable = { closest: (selector: string) => { getAttribute: (name: string) => string | null } | null };

const hasClosest = (target: unknown): target is ClosestCapable => typeof target === 'object' && target !== null && 'closest' in target && typeof target.closest === 'function';

export const resolveLinkLocation = (target: EventTarget | null): string => {
  if (!hasClosest(target)) return OTHER_LINK_LOCATION;
  const value = target.closest(`[${LINK_LOCATION_ATTRIBUTE}]`)?.getAttribute(LINK_LOCATION_ATTRIBUTE);
  if (value === null || value === undefined || value === '') return OTHER_LINK_LOCATION;
  return value;
};
