import { CatalogSection } from "@/components/CatalogSection";
import { HeroSection } from "@/components/HeroSection";
import { JsonLd } from "@/components/JsonLd";
import { Marquee } from "@/components/Marquee";
import { productRepo } from "@/lib/repository";
import { storeJsonLd } from "@/lib/seo";

export default async function HomePage() {
  const products = await productRepo.list();
  return (
    <>
      <JsonLd data={storeJsonLd(products)} />
      <HeroSection products={products} />
      <Marquee />
      <CatalogSection products={products} />
    </>
  );
}
