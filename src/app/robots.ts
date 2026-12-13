import { MetadataRoute } from 'next';
import { getSiteUrl, getStoreSettings } from '@/lib/site-config';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const baseUrl = getSiteUrl();
  const settings = await getStoreSettings();
  const isStaging = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production';

  if (isStaging || settings.seo.allowIndexing === false) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/_next/static/', '/images/', '/logo/'],
        disallow: [
          '/admin/',
          '/api/',
          '/account/',
          '/cart',
          '/checkout/',
          '/auth/',
          '/login',
          '/register',
          '/search',
          '/order-success/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
