import type { Metadata } from 'next';
import { BRAND } from '@/lib/constants';
import { getSiteUrl } from '@/lib/store-settings-types';

export function buildCanonicalUrl(path: string = '/'): string {
  const base = getSiteUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return normalizedPath === '/' ? base : `${base}${normalizedPath}`;
}

export function resolveAbsoluteImageUrl(imageUrl?: string | null): string {
  const base = getSiteUrl();
  if (!imageUrl) return `${base}/opengraph-image`;
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl.replace(/^http:\/\//i, 'https://');
  }
  return `${base}${imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`}`;
}

interface BuildPageMetadataInput {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  type?: 'website' | 'article';
  noIndex?: boolean;
}

export function buildPageMetadata({
  title,
  description,
  path,
  image,
  type = 'website',
  noIndex = false,
}: BuildPageMetadataInput): Metadata {
  const canonicalUrl = buildCanonicalUrl(path);
  const ogImage = resolveAbsoluteImageUrl(image);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: BRAND.name,
      type,
      locale: 'en_IN',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export function buildOrganizationJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'OnlineStore'],
        '@id': `${siteUrl}/#organization`,
        name: BRAND.name,
        legalName: BRAND.legalName,
        url: siteUrl,
        logo: `${siteUrl}/logo/little_cuckoo_primary.svg`,
        email: BRAND.email,
        telephone: BRAND.phone,
        address: {
          '@type': 'PostalAddress',
          streetAddress: `${BRAND.address.line1}, ${BRAND.address.road}`,
          addressLocality: BRAND.address.city,
          addressRegion: BRAND.address.state,
          postalCode: BRAND.address.pincode,
          addressCountry: 'IN',
        },
        taxID: BRAND.gstin,
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: `${BRAND.name} — ${BRAND.tagline}`,
        publisher: { '@id': `${siteUrl}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${siteUrl}/shop?search={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path),
    })),
  };
}

export function buildProductJsonLd(product: any) {
  const siteUrl = getSiteUrl();
  const productUrl = buildCanonicalUrl(`/product/${product.slug}`);
  const images = (product.images || []).map((img: any) => resolveAbsoluteImageUrl(img.url));
  const price = product.salePrice || product.regularPrice;
  const totalStock = (product.variants || []).reduce((sum: number, v: any) => sum + (v.stock || 0), 0);

  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.shortDescription || product.description,
    sku: product.sku,
    image: images.length > 0 ? images : [resolveAbsoluteImageUrl(null)],
    url: productUrl,
    brand: {
      '@type': 'Brand',
      name: BRAND.name,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'INR',
      price: Number(price).toFixed(2),
      availability: totalStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: BRAND.legalName,
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'IN',
        },
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: price >= BRAND.freeShippingThreshold ? '0' : String(BRAND.standardShippingFee),
          currency: 'INR',
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 7,
        returnMethod: 'https://schema.org/ReturnByMail',
      },
    },
  };

  if (product.reviews && product.reviews.length > 0) {
    const avg =
      product.reviews.reduce((sum: number, r: any) => sum + Number(r.rating || 5), 0) /
      product.reviews.length;
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: avg.toFixed(1),
      reviewCount: product.reviews.length,
    };
  }

  return schema;
}

export function buildArticleJsonLd(post: {
  slug: string;
  title: string;
  excerpt: string;
  image: string;
  author: string;
  date: string;
}) {
  const siteUrl = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    image: resolveAbsoluteImageUrl(post.image),
    author: {
      '@type': 'Person',
      name: post.author,
    },
    publisher: {
      '@type': 'Organization',
      name: BRAND.name,
      logo: {
        '@type': 'ImageObject',
        url: `${siteUrl}/logo/little_cuckoo_primary.svg`,
      },
    },
    datePublished: post.date,
    mainEntityOfPage: buildCanonicalUrl(`/blog/${post.slug}`),
  };
}
