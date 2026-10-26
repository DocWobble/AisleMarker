import type { StoredCatalogProduct } from './catalog';

/** Drop expired private observations without rebuilding public facts or refreshing their source dates. */
export function pruneCatalogEvidence(product: StoredCatalogProduct, now: number): StoredCatalogProduct | null {
  if (product.expiresAt <= now) return null;
  const observations = product.observations.filter(observation => observation.expiresAt > now);
  if (observations.length === product.observations.length) return product;
  return { ...product, observations };
}
