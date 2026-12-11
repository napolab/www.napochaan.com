import { render } from 'vitest-browser-react';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { SiteFooter } from './index';
import { withAppProviders } from '@components/app-providers';

import { FooterNav } from './footer-nav';

describe('SiteFooter', () => {
  it('renders a contentinfo footer with copyright', async () => {
    await render(<SiteFooter />);
    await expect.element(page.getByRole('contentinfo')).toBeInTheDocument();
    await expect.element(page.getByText(/napochaan/)).toBeInTheDocument();
  });

  it('links to the contact page', async () => {
    await render(<SiteFooter />);
    await expect.element(page.getByRole('link', { name: 'contact' })).toHaveAttribute('href', '/contact');
  });

  it('links to the colophon', async () => {
    await render(<SiteFooter />);
    await expect.element(page.getByRole('link', { name: 'colophon' })).toHaveAttribute('href', '/colophon');
  });

  it('links to the privacy policy', async () => {
    await render(<SiteFooter />);
    await expect.element(page.getByRole('link', { name: 'privacy' })).toHaveAttribute('href', '/privacy');
  });

  it('links to the sitemap.xml resource', async () => {
    await render(<SiteFooter />);
    // Plain anchor (full navigation) — sitemap.xml is an XML metadata route, not a
    // client-routable page, so it must not go through react-aria's RouterProvider.
    await expect.element(page.getByRole('link', { name: 'sitemap' })).toHaveAttribute('href', '/sitemap.xml');
  });

  it('renders a footer navigation listing every site section', async () => {
    await render(<SiteFooter />);
    await expect.element(page.getByRole('navigation', { name: 'フッターナビゲーション' })).toBeInTheDocument();
    await expect.element(page.getByRole('link', { name: 'index' })).toHaveAttribute('href', '/');
    await expect.element(page.getByRole('link', { name: 'blog' })).toHaveAttribute('href', '/blog');
  });

  it('still shows the build status line', async () => {
    await render(<SiteFooter buildId="abc123" />);
    await expect.element(page.getByText(/build abc123/)).toBeInTheDocument();
  });

  it('marks the active section from the provided pathname', async () => {
    const FooterNavAt = withAppProviders(FooterNav);
    await render(<FooterNavAt pathname="/blog/post" props={{}} />);
    await expect.element(page.getByRole('navigation', { name: 'フッターナビゲーション' }).getByRole('link', { name: 'blog' })).toHaveAttribute('data-active', 'true');
  });
});
