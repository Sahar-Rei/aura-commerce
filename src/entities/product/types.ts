export interface ProductPublic {
  id: string;
  sku: string;
  title: string;
  description: string;
  priceCents: number;
  category: string;
  stock: number;
  imageUrls: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductAdmin extends ProductPublic {
  costCents: number;
}

export type ProductItem = ProductPublic & {
  costCents?: number;
};

export interface ProductUpsertPayload {
  sku: string;
  title: string;
  description: string;
  priceCents: number;
  costCents: number;
  category: string;
  stock: number;
  imageUrls: string[];
  active: boolean;
}
