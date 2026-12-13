'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Home, ShoppingBag, Search, Sparkles, ArrowRight } from 'lucide-react';

const POPULAR_COLLECTIONS = [
  { label: 'Newborn Essentials', href: '/shop?category=newborn-essentials' },
  { label: 'Organic Rompers', href: '/shop?category=rompers-and-bodysuits' },
  { label: 'Sleepwear & Swaddles', href: '/shop?category=sleepwear-and-swaddles' },
  { label: 'Baby Dresses', href: '/shop?category=dresses-and-sets' },
  { label: 'Gift Hampers', href: '/shop?category=gift-hampers-and-bundles' },
];

export default function NotFound() {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    router.push(`/shop?search=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center space-y-8">
      {/* Pastel Visual Card */}
      <div className="relative mx-auto w-28 h-28 rounded-4xl bg-gradient-to-br from-strawberry-100 via-butter-100 to-babyblue-100 border-4 border-white shadow-card flex items-center justify-center">
        <span className="font-serif text-4xl font-bold text-strawberry-500">404</span>
        <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-butter-300 flex items-center justify-center shadow-xs">
          <Sparkles className="w-4 h-4 text-charcoal-700" />
        </span>
      </div>

      <div className="space-y-3">
        <span className="text-xs font-bold uppercase tracking-widest text-strawberry-500">
          Page Not Found
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl text-charcoal-700">
          Oops! This little page wandered away.
        </h1>
        <p className="text-xs sm:text-sm text-cocoa-500 max-w-lg mx-auto leading-relaxed">
          The baby garment or collection link you followed may have moved or is no longer available. Try searching below or explore our soft organic collections.
        </p>
      </div>

      {/* Product Search */}
      <form onSubmit={handleSearch} className="max-w-md mx-auto flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-cocoa-300 absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search organic rompers, swaddles..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400 shadow-xs"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-full bg-charcoal-700 hover:bg-charcoal-900 text-white text-xs font-bold transition-colors"
        >
          Search
        </button>
      </form>

      {/* Primary CTAs */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="py-3 px-6 rounded-full bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold text-xs sm:text-sm shadow-pill transition-all flex items-center gap-2"
        >
          <Home className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>
        <Link
          href="/collections"
          className="py-3 px-6 rounded-full bg-white hover:bg-vanilla-200 text-charcoal-700 border border-cocoa-500/20 font-bold text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2"
        >
          <ShoppingBag className="w-4 h-4 text-strawberry-500" />
          <span>Explore Collections</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Popular Collections */}
      <div className="pt-6 border-t border-cocoa-500/10 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-cocoa-400">
          Popular Baby Collections
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {POPULAR_COLLECTIONS.map((col) => (
            <Link
              key={col.href}
              href={col.href}
              className="px-3.5 py-1.5 rounded-full bg-white border border-cocoa-500/15 hover:border-strawberry-400 hover:text-strawberry-600 text-xs font-medium text-charcoal-700 transition-colors"
            >
              {col.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
