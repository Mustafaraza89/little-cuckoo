import { permanentRedirect } from 'next/navigation';

export default function CollectionSlugRedirect({ params }: { params: { slug: string } }) {
  permanentRedirect(`/shop?category=${params.slug}`);
}
