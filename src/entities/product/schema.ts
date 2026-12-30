import { z } from 'zod';

export const ProductFormSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, 'SKU must be at least 2 characters')
    .max(40, 'SKU max length is 40')
    .regex(/^[A-Za-z0-9_-]+$/, 'SKU must be alphanumeric with dashes or underscores'),
  title: z.string().trim().min(2, 'Title is required').max(120),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  priceDollars: z.number().positive('Price must be greater than $0.00').max(1_000_000),
  costDollars: z.number().min(0, 'Cost cannot be negative').max(1_000_000),
  category: z.string().trim().min(2, 'Category is required').max(50),
  stock: z.number().int().min(0, 'Stock cannot be negative').max(1_000_000),
  imageUrlsText: z.string().trim().min(1, 'Provide at least one image URL'),
  active: z.boolean(),
});

export type ProductFormValues = z.infer<typeof ProductFormSchema>;
