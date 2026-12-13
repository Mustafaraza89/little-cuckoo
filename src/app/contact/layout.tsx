import React from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata = buildPageMetadata({
  title: 'Contact Us',
  description:
    'Contact Little Cuckoo customer care in Rajkot, Gujarat for baby clothing sizing help, WhatsApp orders, bulk gift hampers, or order support.',
  path: '/contact',
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
