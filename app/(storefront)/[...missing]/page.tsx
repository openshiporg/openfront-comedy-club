import { notFound } from 'next/navigation';

export const metadata = { title: 'Page not found', robots: { index: false } };

// Any address the site does not have gets the storefront's own "Page not found", with the logo, menu and a way back.
export default function Missing() {
  notFound();
}
