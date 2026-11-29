import type { PackageOrigin, PackageSideLabel, ProductCategory } from './types';

export interface DatasetProductImage {
  side: PackageSideLabel;
  key: string;
  thumbUrl: string;
  fullUrl: string;
}

export interface DatasetProduct {
  code: string;
  productName: string;
  brands: string;
  quantity: string;
  category: ProductCategory;
  origin: PackageOrigin;
  manufacturingPlaces: string | null;
  origins: string | null;
  categoriesText: string | null;
  ingredientsText: string | null;
  labelsTags: string[];
  scansCount: number;
  sourceSplit: 'food.parquet' | 'beauty.parquet';
  qrGroundTruthJson: string;
  images: DatasetProductImage[];
}

export interface DatasetCatalogSummary {
  totalProducts: number;
  sourceDataset: string;
  sourceUrl: string;
  foodCount: number;
  beautyCount: number;
  domesticCount: number;
  importedCount: number;
}

export interface DatasetProductsResponse {
  products: DatasetProduct[];
  total: number;
  summary: DatasetCatalogSummary;
}
