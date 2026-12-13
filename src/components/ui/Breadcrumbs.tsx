import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { buildBreadcrumbJsonLd } from '@/lib/seo';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export default function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  if (!items || items.length === 0) return null;

  const jsonLd = buildBreadcrumbJsonLd(items);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-cocoa-500 mb-5">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <React.Fragment key={item.path + idx}>
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-cocoa-300 shrink-0" />}
              {isLast ? (
                <span aria-current="page" className="font-semibold text-charcoal-700 truncate max-w-[220px] sm:max-w-none">
                  {item.name}
                </span>
              ) : (
                <Link href={item.path} className="hover:text-strawberry-600 transition-colors whitespace-nowrap">
                  {item.name}
                </Link>
              )}
            </React.Fragment>
          );
        })}
      </nav>
    </>
  );
}
