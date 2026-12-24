import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { ProductCard } from "@/components/ProductCard";
import { ProductPurchase } from "@/components/ProductPurchase";
import { productRepo } from "@/lib/repository";
import { productJsonLd } from "@/lib/seo";

type Props = PageProps<"/product/[slug]">;

export async function generateStaticParams() {
  return (await productRepo.list()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await productRepo.getBySlug((await params).slug);
  if (!product) return {};
  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: { title: product.name, description: product.description, images: [product.images.model] },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await productRepo.getBySlug((await params).slug);
  if (!product) notFound();
  const related = await productRepo.getRelated(product.id);

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-8 sm:px-8 sm:py-12">
      <JsonLd data={productJsonLd(product)} />
      <ProductPurchase key={product.id} product={product} />
      <section aria-labelledby="related-title" className="mt-20 border-t border-line pt-12">
        <h2 id="related-title" className="font-display text-4xl">
          Try these with it
        </h2>
        <ul className="mt-8 grid gap-x-6 gap-y-12 min-[480px]:grid-cols-2 lg:grid-cols-3">
          {related.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
