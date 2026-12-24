import { JsonProductRepository } from "./json.repository";
import type { ProductRepository } from "./types";

/** Swap the data source here and nowhere else (see supabase.repository.stub.ts). */
export const productRepo: ProductRepository = new JsonProductRepository();

export type * from "./types";
