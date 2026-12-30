import { z } from 'zod';

export const CheckoutFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  line1: z.string().trim().min(3, 'Street address is required').max(200),
  city: z.string().trim().min(2, 'City is required').max(100),
  postalCode: z.string().trim().min(2, 'Postal code is required').max(24),
  country: z.string().trim().min(2, 'Country is required').max(80),
  notes: z.string().trim().max(500).optional().default(''),
});

export type CheckoutFormValues = z.infer<typeof CheckoutFormSchema>;
