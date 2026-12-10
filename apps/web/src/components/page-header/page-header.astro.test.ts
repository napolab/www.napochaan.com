import { describe, expect, it } from 'vitest';

import { renderComponent } from '../../test-utils/astro-container';
import { leafElementCountOf, renderReactMarkup, scrambleTextCountOf, stripIslands } from '../../test-utils/island-parity';
import Twin from './page-header.astro';
import { PageHeader } from './index';

const cases = [
  {
    title: 'colophon',
    breadcrumbs: [{ href: '/', label: 'home' }, { label: 'colophon' }],
    kicker: '// How to build',
    lead: 'Are you really seeing me?',
    leadReveal: 'scramble' as const,
    annotation: 'この世界だけに閉じている',
  },
  { title: 'news', breadcrumbs: [{ href: '/', label: 'home' }, { label: 'news' }], lead: 'お知らせ', titleTracking: 'tight' as const },
];

describe('page-header.astro', () => {
  it.each(cases)('renders the same markup as the PageHeader Server Component (%#)', async (props) => {
    const html = await renderComponent(Twin, { props });
    expect(stripIslands(html)).toBe(renderReactMarkup(PageHeader, props));
  });

  it('hydrates nothing; crumbs and lead are <scramble-text> elements', async () => {
    const [props] = cases;
    const html = await renderComponent(Twin, { props });
    expect([...html.matchAll(/component-export="([^"]+)"/g)].map((match) => match[1])).toEqual([]);
    // ScrambleText ships as the <scramble-text> element, not an island.
    expect(scrambleTextCountOf(html)).toBe(2);
  });

  // The tight title starts unmarked (fallback-only stack); <title-font-swap> marks it.
  it('wraps only a tight title in <title-font-swap>, unmarked at SSR', async () => {
    const [wide, tight] = cases;
    const tightHTML = await renderComponent(Twin, { props: tight });
    expect(leafElementCountOf(tightHTML, 'title-font-swap')).toBe(1);
    expect(tightHTML).toMatch(/<title-font-swap class="[^"]+"><h1 class="[^"]+" data-tracking="tight">news<\/h1><\/title-font-swap>/);
    expect(leafElementCountOf(await renderComponent(Twin, { props: wide }), 'title-font-swap')).toBe(0);
  });
});
