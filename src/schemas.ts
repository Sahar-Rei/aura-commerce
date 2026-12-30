import { z } from 'zod';
import { TOTAL_BASIS_POINTS } from './constants';

export const UserStatusSchema = z.enum(['active', 'suspended']);

export const ProductCreateSchema = z.object({
  sku: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/, 'SKU must be alphanumeric with dashes or underscores'),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(2000),
  priceCents: z.number().int().min(1).max(100_000_000),
  costCents: z.number().int().min(0).max(100_000_000),
  category: z.string().trim().min(2).max(50),
  stock: z.number().int().min(0).max(1_000_000),
  imageUrls: z
    .array(z.string().trim().url('Image URL must be valid'))
    .min(1, 'At least one image URL is required')
    .max(8),
  active: z.boolean().default(true),
});

export const ProductUpdateSchema = ProductCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  'At least one field must be provided for update',
);

export const OrderItemInputSchema = z.object({
  productId: z.string().trim().min(1).max(128),
  quantity: z.number().int().min(1).max(100),
});

export const ShippingAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  line1: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(2).max(24),
  country: z.string().trim().min(2).max(80),
});

export const CreateOrderSchema = z.object({
  items: z.array(OrderItemInputSchema).min(1, 'Order must contain at least one item').max(50),
  shippingAddress: ShippingAddressSchema,
  notes: z.string().trim().max(500).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const RefundOrderSchema = z.object({
  reason: z.string().trim().min(3).max(300),
  restock: z.boolean().optional().default(true),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const StaffMemberSchema = z.object({
  id: z.string().trim().min(2).max(64).regex(/^[a-z0-9_-]+$/),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  roleTitle: z.string().trim().min(2).max(80),
  shareBps: z.number().int().min(0).max(TOTAL_BASIS_POINTS),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
  active: z.boolean().default(true),
});

export const UpdateStaffSharesSchema = z
  .object({
    members: z.array(StaffMemberSchema).max(25),
  })
  .superRefine((data, ctx) => {
    const ids = new Set<string>();
    let totalBps = 0;
    for (const member of data.members) {
      if (ids.has(member.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate staff member id: ${member.id}`,
          path: ['members'],
        });
      }
      ids.add(member.id);
      if (member.active) {
        totalBps += member.shareBps;
      }
    }
    if (totalBps > TOTAL_BASIS_POINTS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Total active staff share allocation (${(totalBps / 100).toFixed(2)}%) cannot exceed 100.00%`,
        path: ['members'],
      });
    }
  });

export const CreatePayoutSchema = z.object({
  staffMemberId: z.string().trim().min(2).max(64),
  amountCents: z.number().int().positive().max(1_000_000_000).optional(),
  note: z.string().trim().max(300).optional().default('Settled commission payout'),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const UpdateUserStatusSchema = z.object({
  status: UserStatusSchema,
});
