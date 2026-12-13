import { permanentRedirect } from 'next/navigation';

export default function ProductSlugAlias({ params }: { params: { slug: string } }) {
  permanentRedirect(`/product/${params.slug}`);
}
