import { describe, expect, it } from 'vitest';

import { renderComponent } from '../../test-utils/astro-container';
import ContactCta from './contact-cta.astro';

const hrefsOf = (html: string): string[] => [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1] ?? '');

describe('contact-cta.astro', () => {
  it('booking: booking info first, the form with the booking topic second', async () => {
    const html = await renderComponent(ContactCta, { props: { variant: 'booking' } });
    expect(html).toContain('DJ・VJ のブッキング・演出のご相談はこちらから');
    expect(hrefsOf(html)).toEqual(['/news/dj-vj-booking', '/contact?topic=booking']);
    expect(html).toContain('data-link-location="contact_cta"');
  });

  it('work: the form with the work topic first, booking info second', async () => {
    const html = await renderComponent(ContactCta, { props: { variant: 'work' } });
    expect(html).toContain('Web 制作・開発のご相談はこちらから');
    expect(hrefsOf(html)).toEqual(['/contact?topic=work', '/news/dj-vj-booking']);
  });

  it('takes the region name from `location` and keeps ids unique per region', async () => {
    const html = await renderComponent(ContactCta, { props: { variant: 'general', location: 'about_cta' } });
    expect(html).toContain('data-link-location="about_cta"');
    expect(html).toContain('aria-labelledby="about_cta-note"');
    expect(hrefsOf(html)[0]).toBe('/contact');
  });
});
