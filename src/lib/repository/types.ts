export type ProductCategory = "Outerwear" | "Shirts" | "Eastern Luxury" | "Streetwear";
export type TryOnCategory = "upper_body" | "lower_body" | "dresses";

export interface ProductImages {
  /** Garment worn, portrait. */
  model: string;
  /** Background-free garment, tightly cropped. */
  garmentFlatLay: string;
  /**
   * The flat-lay with its neck opening cut away, so the shopper's own neck shows through.
   * Must have the same dimensions as garmentFlatLay, which is used when this is missing.
   */
  tryOn?: string;
  detail: string;
}

export interface ProductColor {
  name: string;
  hex: string;
  /** Falls back to the product's own images when a colour has not been photographed. */
  images?: ProductImages;
}

export interface SizeStock {
  size: string;
  stock: number;
}

/**
 * Where the flat-lay sits on a body, in units of shoulder width, so it holds for any photo.
 * Optional: `defaultOverlay` in src/lib/tryon/placement.ts covers products without one.
 */
export interface GarmentOverlay {
  /** Garment image width / shoulder width. */
  widthRatio: number;
  /** Distance from the shoulder line down to the top of the garment image. Negative = above. */
  topOffset: number;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  compareAtPrice: number | null;
  description: string;
  fabric: string;
  fitNote: string;
  colors: ProductColor[];
  sizes: SizeStock[];
  images: ProductImages;
  tryOnCategory: TryOnCategory;
  overlay?: GarmentOverlay;
  /** "001", "002", ... ascending order in the catalogue. */
  featuredOrder: string;
}

export interface ProductFilter {
  category?: ProductCategory;
  search?: string;
  /** Only products with this size in stock. */
  size?: string;
  inStockOnly?: boolean;
  limit?: number;
}

export interface CartItem {
  productId: string;
  slug: string;
  sku: string;
  name: string;
  color: string;
  size: string;
  price: number;
  quantity: number;
  image: string;
  /** Stock when added, caps the quantity stepper. */
  maxQuantity: number;
}

export type TryOnFallbackReason =
  | "not_configured"
  | "unsupported_category"
  | "timeout"
  | "rate_limited"
  | "invalid_input"
  | "upstream_error";

export type TryOnResult =
  | { mode: "ai"; image: string; durationMs: number }
  | { mode: "fallback"; reason: TryOnFallbackReason };

/** The only door to catalogue data. Implementations are swapped in ./index.ts. */
export interface ProductRepository {
  list(filter?: ProductFilter): Promise<Product[]>;
  getById(id: string): Promise<Product | null>;
  getBySlug(slug: string): Promise<Product | null>;
  getRelated(id: string, limit?: number): Promise<Product[]>;
  /** Units available, 0 for unknown products or sizes. */
  getStock(id: string, size: string): Promise<number>;
}
