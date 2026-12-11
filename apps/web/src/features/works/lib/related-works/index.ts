import type { WorkRow } from '../../work-row';

// Newest first: year, then the precise date when both have one.
const byRecencyDesc = (a: WorkRow, b: WorkRow): number => {
  if (a.year !== b.year) return b.year - a.year;

  return (b.date ?? '').localeCompare(a.date ?? '');
};

// Works sharing `work`'s type, excluding `work` itself, in the input order. When fewer
// than `limit` share the type, the remaining slots are filled with the other works,
// most recent first, so every work links to `limit` others (fewer only when the whole
// archive is smaller). Pure.
export const relatedWorks = (works: readonly WorkRow[], work: WorkRow, limit = 3): WorkRow[] => {
  const others = works.filter((candidate) => candidate.id !== work.id);
  const sameType = others.filter((candidate) => candidate.type === work.type).slice(0, limit);
  if (sameType.length >= limit) return sameType;

  const fill = others.filter((candidate) => candidate.type !== work.type).sort(byRecencyDesc);

  return [...sameType, ...fill].slice(0, limit);
};
