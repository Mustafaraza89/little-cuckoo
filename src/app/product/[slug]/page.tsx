import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import ProductDetailClient from '@/components/product/ProductDetailClient';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { buildCanonicalUrl, buildPageMetadata, buildProductJsonLd } from '@/lib/seo';

export const revalidate = 0;

interface ProductPageProps {
  params: {
    slug: string;
  };
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = params;
  const product = await prisma.product.findFirst({
    where: { OR: [{ slug }, { id: slug }] },
    include: { images: { orderBy: { sortOrder: 'asc' } } },
  });

  if (!product) {
    return buildPageMetadata({
      title: 'Product Not Found',
      description: 'Requested organic baby apparel item could not be found.',
      path: `/product/${slug}`,
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: product.seoTitle || product.title,
    description:
      product.seoDescription ||
      product.shortDescription ||
      product.description.slice(0, 155),
    path: `/product/${product.slug}`,
    image: product.ogImageUrl || product.images[0]?.url,
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = params;

  const product = await prisma.product.findFirst({
    where: { OR: [{ slug }, { id: slug }] },
    include: {
      category: true,
      images: { orderBy: { sortOrder: 'asc' } },
      variants: true,
      reviews: {
        where: { isApproved: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!product) {
    notFound();
  }

  const relatedProducts = await prisma.product.findMany({
    where: {
      categoryId: product.categoryId,
      id: { not: product.id },
      status: 'PUBLISHED',
    },
    take: 4,
    include: {
      category: true,
      images: { orderBy: { sortOrder: 'asc' } },
      variants: true,
    },
  });

  const productJsonLd = buildProductJsonLd(product);
  const canonicalProductUrl = buildCanonicalUrl(`/product/${product.slug}`);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <Breadcrumbs
        items={[
          { name: 'Home', path: '/' },
          { name: 'Collections', path: '/collections' },
          ...(product.category
            ? [{ name: product.category.name, path: `/shop?category=${product.category.slug}` }]
            : []),
          { name: product.title, path: `/product/${product.slug}` },
        ]}
      />
      <ProductDetailClient
        product={product}
        relatedProducts={relatedProducts}
        canonicalUrl={canonicalProductUrl}
      />
    </div>
  );
}
