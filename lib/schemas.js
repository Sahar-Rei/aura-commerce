"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateUserStatusSchema = exports.CreatePayoutSchema = exports.UpdateStaffSharesSchema = exports.StaffMemberSchema = exports.RefundOrderSchema = exports.CreateOrderSchema = exports.ShippingAddressSchema = exports.OrderItemInputSchema = exports.ProductUpdateSchema = exports.ProductCreateSchema = exports.UserStatusSchema = void 0;
const zod_1 = require("zod");
const constants_1 = require("./constants");
exports.UserStatusSchema = zod_1.z.enum(['active', 'suspended']);
exports.ProductCreateSchema = zod_1.z.object({
    sku: zod_1.z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/, 'SKU must be alphanumeric with dashes or underscores'),
    title: zod_1.z.string().trim().min(2).max(120),
    description: zod_1.z.string().trim().min(10).max(2000),
    priceCents: zod_1.z.number().int().min(1).max(100_000_000),
    costCents: zod_1.z.number().int().min(0).max(100_000_000),
    category: zod_1.z.string().trim().min(2).max(50),
    stock: zod_1.z.number().int().min(0).max(1_000_000),
    imageUrls: zod_1.z
        .array(zod_1.z.string().trim().url('Image URL must be valid'))
        .min(1, 'At least one image URL is required')
        .max(8),
    active: zod_1.z.boolean().default(true),
});
exports.ProductUpdateSchema = exports.ProductCreateSchema.partial().refine((value) => Object.keys(value).length > 0, 'At least one field must be provided for update');
exports.OrderItemInputSchema = zod_1.z.object({
    productId: zod_1.z.string().trim().min(1).max(128),
    quantity: zod_1.z.number().int().min(1).max(100),
});
exports.ShippingAddressSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2).max(120),
    line1: zod_1.z.string().trim().min(3).max(200),
    city: zod_1.z.string().trim().min(2).max(100),
    postalCode: zod_1.z.string().trim().min(2).max(24),
    country: zod_1.z.string().trim().min(2).max(80),
});
exports.CreateOrderSchema = zod_1.z.object({
    items: zod_1.z.array(exports.OrderItemInputSchema).min(1, 'Order must contain at least one item').max(50),
    shippingAddress: exports.ShippingAddressSchema,
    notes: zod_1.z.string().trim().max(500).optional().default(''),
    idempotencyKey: zod_1.z.string().trim().min(8).max(128).optional(),
});
exports.RefundOrderSchema = zod_1.z.object({
    reason: zod_1.z.string().trim().min(3).max(300),
    restock: zod_1.z.boolean().optional().default(true),
    idempotencyKey: zod_1.z.string().trim().min(8).max(128).optional(),
});
exports.StaffMemberSchema = zod_1.z.object({
    id: zod_1.z.string().trim().min(2).max(64).regex(/^[a-z0-9_-]+$/),
    name: zod_1.z.string().trim().min(2).max(80),
    email: zod_1.z.string().trim().email(),
    roleTitle: zod_1.z.string().trim().min(2).max(80),
    shareBps: zod_1.z.number().int().min(0).max(constants_1.TOTAL_BASIS_POINTS),
    color: zod_1.z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
    active: zod_1.z.boolean().default(true),
});
exports.UpdateStaffSharesSchema = zod_1.z
    .object({
    members: zod_1.z.array(exports.StaffMemberSchema).max(25),
})
    .superRefine((data, ctx) => {
    const ids = new Set();
    let totalBps = 0;
    for (const member of data.members) {
        if (ids.has(member.id)) {
            ctx.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                message: `Duplicate staff member id: ${member.id}`,
                path: ['members'],
            });
        }
        ids.add(member.id);
        if (member.active) {
            totalBps += member.shareBps;
        }
    }
    if (totalBps > constants_1.TOTAL_BASIS_POINTS) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            message: `Total active staff share allocation (${(totalBps / 100).toFixed(2)}%) cannot exceed 100.00%`,
            path: ['members'],
        });
    }
});
exports.CreatePayoutSchema = zod_1.z.object({
    staffMemberId: zod_1.z.string().trim().min(2).max(64),
    amountCents: zod_1.z.number().int().positive().max(1_000_000_000).optional(),
    note: zod_1.z.string().trim().max(300).optional().default('Settled commission payout'),
    idempotencyKey: zod_1.z.string().trim().min(8).max(128).optional(),
});
exports.UpdateUserStatusSchema = zod_1.z.object({
    status: exports.UserStatusSchema,
});
//# sourceMappingURL=schemas.js.map