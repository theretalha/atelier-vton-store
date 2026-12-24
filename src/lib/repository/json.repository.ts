import data from "@/data/products.json";
import { filterProducts } from "./filter";
import type { Product, ProductFilter, ProductRepository } from "./types";

const products = data as Product[];

export class JsonProductRepository implements ProductRepository {
  async list(filter?: ProductFilter) {
    return filterProducts(products, filter);
  }

  async getById(id: string) {
    return products.find((p) => p.id === id) ?? null;
  }

  async getBySlug(slug: string) {
    return products.find((p) => p.slug === slug) ?? null;
  }

  async getRelated(id: string, limit = 3) {
    const source = products.find((p) => p.id === id);
    if (!source) return [];
    // Same category first, then the closest in price.
    const score = (p: Product) =>
      (p.category === source.category ? 0 : 1) + Math.min(0.99, Math.abs(p.price - source.price) / source.price);
    return products
      .filter((p) => p.id !== id)
      .sort((a, b) => score(a) - score(b))
      .slice(0, limit);
  }

  async getStock(id: string, size: string) {
    const product = await this.getById(id);
    return product?.sizes.find((s) => s.size === size)?.stock ?? 0;
  }
}
