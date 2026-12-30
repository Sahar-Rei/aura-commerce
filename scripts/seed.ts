import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Default to local Firestore emulator when FIRESTORE_EMULATOR_HOST is not explicitly disabled
if (!process.env['FIRESTORE_EMULATOR_HOST'] && !process.env['GOOGLE_APPLICATION_CREDENTIALS']) {
  process.env['FIRESTORE_EMULATOR_HOST'] = '127.0.0.1:8080';
}

const projectId = process.env['FIREBASE_PROJECT_ID'] ?? 'aura-commerce-demo';

if (getApps().length === 0) {
  initializeApp({ projectId });
}

const db = getFirestore();

function daysAgoIso(daysAgo: number, hourUtc = 14): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  date.setUTCHours(hourUtc, 30, 0, 0);
  return date.toISOString();
}

const SEED_PRODUCTS = [
  {
    id: 'prod_monolith_75',
    sku: 'AUR-KBD-75',
    title: 'Monolith 75% CNC Keyboard',
    description:
      'Gasket-mounted 6063 anodized aluminum mechanical keyboard with brass weight, hot-swap PCB, and acoustic silicone core.',
    priceCents: 28900,
    costCents: 13200,
    category: 'Keyboards',
    stock: 18,
    imageUrls: [
      'https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80',
    ],
    active: true,
    createdAt: daysAgoIso(14),
  },
  {
    id: 'prod_reference_dac',
    sku: 'AUR-AUD-DAC2',
    title: 'Studio Reference DAC / Amp',
    description:
      'Balanced dual-mono desktop DAC and Class-A headphone amplifier engineered for zero-floor studio monitoring.',
    priceCents: 42000,
    costCents: 19500,
    category: 'Audio',
    stock: 11,
    imageUrls: [
      'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=900&q=80',
    ],
    active: true,
    createdAt: daysAgoIso(13),
  },
  {
    id: 'prod_planar_headphones',
    sku: 'AUR-AUD-PM1',
    title: 'Vanguard Planar Headphones',
    description:
      'Open-back planar magnetic studio headphones with lambskin memory pads and braided OFC balanced cable.',
    priceCents: 54900,
    costCents: 24500,
    category: 'Audio',
    stock: 4,
    imageUrls: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
    ],
    active: true,
    createdAt: daysAgoIso(12),
  },
  {
    id: 'prod_desk_riser',
    sku: 'AUR-WRK-WAL',
    title: 'Walnut & Steel Monitor Shelf',
    description:
      'Solid American black walnut dual-monitor riser with powder-coated steel legs and concealed MagSafe cable channel.',
    priceCents: 19500,
    costCents: 7800,
    category: 'Workstation',
    stock: 26,
    imageUrls: [
      'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=900&q=80',
    ],
    active: true,
    createdAt: daysAgoIso(11),
  },
  {
    id: 'prod_halo_lightbar',
    sku: 'AUR-LGT-HALO',
    title: 'Halo Asymmetric Monitor Light',
    description:
      'CRI 97+ glare-free asymmetric task bar with wireless rotary puck for stepless color temperature control.',
    priceCents: 12900,
    costCents: 4900,
    category: 'Lighting',
    stock: 32,
    imageUrls: [
      'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=80',
    ],
    active: true,
    createdAt: daysAgoIso(10),
  },
  {
    id: 'prod_titanium_dock',
    sku: 'AUR-ACC-TB4',
    title: 'Thunderbolt 4 Studio Hub',
    description:
      '14-port CNC machined aluminum Thunderbolt 4 dock with 96W host charging, 2.5GbE, and dual 6K display support.',
    priceCents: 26900,
    costCents: 11800,
    category: 'Accessories',
    stock: 15,
    imageUrls: [
      'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=900&q=80',
    ],
    active: true,
    createdAt: daysAgoIso(9),
  },
  {
    id: 'prod_chronos_watch',
    sku: 'AUR-WRB-CHR',
    title: 'Chronos Titanium Field Watch',
    description:
      'Grade-5 brushed titanium automatic timepiece with sapphire crystal and FKM fluoroelastomer strap.',
    priceCents: 37500,
    costCents: 16200,
    category: 'Wearables',
    stock: 7,
    imageUrls: [
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
    ],
    active: true,
    createdAt: daysAgoIso(8),
  },
  {
    id: 'prod_wool_deskmat',
    sku: 'AUR-ACC-MAT',
    title: 'Merino Felt Desk Mat (XL)',
    description:
      '4mm dense German merino wool desk mat with natural cork anti-slip backing for acoustic dampening.',
    priceCents: 6800,
    costCents: 2100,
    category: 'Accessories',
    stock: 0,
    imageUrls: [
      'https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?auto=format&fit=crop&w=900&q=80',
    ],
    active: true,
    createdAt: daysAgoIso(7),
  },
];

const SEED_STAFF_CONFIG = {
  id: 'config',
  members: [
    {
      id: 'staff_elena',
      name: 'Elena Vance',
      email: 'elena@aura-commerce.io',
      roleTitle: 'Head of Product',
      shareBps: 2500, // 25.00%
      color: '#6366f1',
      active: true,
    },
    {
      id: 'staff_marcus',
      name: 'Marcus Chen',
      email: 'marcus@aura-commerce.io',
      roleTitle: 'Fulfillment Lead',
      shareBps: 2000, // 20.00%
      color: '#10b981',
      active: true,
    },
    {
      id: 'staff_sora',
      name: 'Sora Takahashi',
      email: 'sora@aura-commerce.io',
      roleTitle: 'Growth & Design',
      shareBps: 1500, // 15.00%
      color: '#f59e0b',
      active: true,
    },
  ],
  updatedAt: daysAgoIso(14),
  updatedBy: 'mrsahargames0@gmail.com',
};

const SEED_USERS = [
  {
    uid: 'seed_admin_sahar',
    email: 'mrsahargames0@gmail.com',
    maskedEmail: 'm***0@gmail.com',
    displayName: 'Sahar (Store Admin)',
    photoURL: null,
    role: 'admin',
    status: 'active',
    orderCount: 1,
    totalSpentCents: 28900,
    createdAt: daysAgoIso(15),
    updatedAt: daysAgoIso(1),
    lastLoginAt: daysAgoIso(1),
  },
  {
    uid: 'seed_client_aria',
    email: 'aria.lin@example.com',
    maskedEmail: 'a***n@example.com',
    displayName: 'Aria Lin',
    photoURL: null,
    role: 'client',
    status: 'active',
    orderCount: 2,
    totalSpentCents: 74400,
    createdAt: daysAgoIso(12),
    updatedAt: daysAgoIso(2),
    lastLoginAt: daysAgoIso(2),
  },
  {
    uid: 'seed_client_devon',
    email: 'devon.brooks@example.com',
    maskedEmail: 'd***s@example.com',
    displayName: 'Devon Brooks',
    photoURL: null,
    role: 'client',
    status: 'active',
    orderCount: 2,
    totalSpentCents: 69800,
    createdAt: daysAgoIso(9),
    updatedAt: daysAgoIso(3),
    lastLoginAt: daysAgoIso(3),
  },
];

const SEED_ORDERS = [
  {
    id: 'seed_order_001',
    orderNumber: 'AUR-SEED-0001',
    userId: 'seed_client_aria',
    userEmail: 'aria.lin@example.com',
    userName: 'Aria Lin',
    status: 'completed',
    items: [
      {
        productId: 'prod_planar_headphones',
        sku: 'AUR-AUD-PM1',
        title: 'Vanguard Planar Headphones',
        imageUrl: SEED_PRODUCTS[2]!.imageUrls[0]!,
        quantity: 1,
        unitPriceCents: 54900,
        unitCostCents: 24500,
        lineTotalCents: 54900,
        lineCostCents: 24500,
      },
      {
        productId: 'prod_desk_riser',
        sku: 'AUR-WRK-WAL',
        title: 'Walnut & Steel Monitor Shelf',
        imageUrl: SEED_PRODUCTS[3]!.imageUrls[0]!,
        quantity: 1,
        unitPriceCents: 19500,
        unitCostCents: 7800,
        lineTotalCents: 19500,
        lineCostCents: 7800,
      },
    ],
    subtotalCents: 74400,
    totalCents: 74400,
    totalCostCents: 32300,
    shippingAddress: {
      fullName: 'Aria Lin',
      line1: '215 Howard St',
      city: 'San Francisco',
      postalCode: '94105',
      country: 'United States',
    },
    notes: '',
    idempotencyKey: 'seed_idem_001',
    createdAt: daysAgoIso(10),
    updatedAt: daysAgoIso(10),
  },
  {
    id: 'seed_order_002',
    orderNumber: 'AUR-SEED-0002',
    userId: 'seed_client_devon',
    userEmail: 'devon.brooks@example.com',
    userName: 'Devon Brooks',
    status: 'refunded',
    items: [
      {
        productId: 'prod_halo_lightbar',
        sku: 'AUR-LGT-HALO',
        title: 'Halo Asymmetric Monitor Light',
        imageUrl: SEED_PRODUCTS[4]!.imageUrls[0]!,
        quantity: 1,
        unitPriceCents: 12900,
        unitCostCents: 4900,
        lineTotalCents: 12900,
        lineCostCents: 4900,
      },
    ],
    subtotalCents: 12900,
    totalCents: 12900,
    totalCostCents: 4900,
    shippingAddress: {
      fullName: 'Devon Brooks',
      line1: '88 Mercer St',
      city: 'New York',
      postalCode: '10012',
      country: 'United States',
    },
    notes: '',
    idempotencyKey: 'seed_idem_002',
    createdAt: daysAgoIso(8),
    updatedAt: daysAgoIso(6),
    refundedAt: daysAgoIso(6),
    refundReason: 'Switched to ultrawide curved bar',
  },
  {
    id: 'seed_order_003',
    orderNumber: 'AUR-SEED-0003',
    userId: 'seed_client_devon',
    userEmail: 'devon.brooks@example.com',
    userName: 'Devon Brooks',
    status: 'completed',
    items: [
      {
        productId: 'prod_reference_dac',
        sku: 'AUR-AUD-DAC2',
        title: 'Studio Reference DAC / Amp',
        imageUrl: SEED_PRODUCTS[1]!.imageUrls[0]!,
        quantity: 1,
        unitPriceCents: 42000,
        unitCostCents: 19500,
        lineTotalCents: 42000,
        lineCostCents: 19500,
      },
      {
        productId: 'prod_titanium_dock',
        sku: 'AUR-ACC-TB4',
        title: 'Thunderbolt 4 Studio Hub',
        imageUrl: SEED_PRODUCTS[5]!.imageUrls[0]!,
        quantity: 1,
        unitPriceCents: 26900,
        unitCostCents: 11800,
        lineTotalCents: 26900,
        lineCostCents: 11800,
      },
    ],
    subtotalCents: 68900,
    totalCents: 68900,
    totalCostCents: 31300,
    shippingAddress: {
      fullName: 'Devon Brooks',
      line1: '88 Mercer St',
      city: 'New York',
      postalCode: '10012',
      country: 'United States',
    },
    notes: 'Signature required',
    idempotencyKey: 'seed_idem_003',
    createdAt: daysAgoIso(3),
    updatedAt: daysAgoIso(3),
  },
  {
    id: 'seed_order_004',
    orderNumber: 'AUR-SEED-0004',
    userId: 'seed_admin_sahar',
    userEmail: 'mrsahargames0@gmail.com',
    userName: 'Sahar (Store Admin)',
    status: 'completed',
    items: [
      {
        productId: 'prod_monolith_75',
        sku: 'AUR-KBD-75',
        title: 'Monolith 75% CNC Keyboard',
        imageUrl: SEED_PRODUCTS[0]!.imageUrls[0]!,
        quantity: 1,
        unitPriceCents: 28900,
        unitCostCents: 13200,
        lineTotalCents: 28900,
        lineCostCents: 13200,
      },
    ],
    subtotalCents: 28900,
    totalCents: 28900,
    totalCostCents: 13200,
    shippingAddress: {
      fullName: 'Sahar',
      line1: '101 Studio Way',
      city: 'Austin',
      postalCode: '78701',
      country: 'United States',
    },
    notes: 'Studio QA unit',
    idempotencyKey: 'seed_idem_004',
    createdAt: daysAgoIso(1),
    updatedAt: daysAgoIso(1),
  },
];

const SEED_LEDGER = [
  {
    id: 'seed_tx_sale_001',
    type: 'sale',
    amountCents: 74400,
    costCents: 32300,
    orderId: 'seed_order_001',
    orderNumber: 'AUR-SEED-0001',
    userId: 'seed_client_aria',
    actorUid: 'seed_client_aria',
    actorEmail: 'aria.lin@example.com',
    note: 'Order AUR-SEED-0001 (2 SKUs)',
    createdAt: daysAgoIso(10),
  },
  {
    id: 'seed_tx_sale_002',
    type: 'sale',
    amountCents: 12900,
    costCents: 4900,
    orderId: 'seed_order_002',
    orderNumber: 'AUR-SEED-0002',
    userId: 'seed_client_devon',
    actorUid: 'seed_client_devon',
    actorEmail: 'devon.brooks@example.com',
    note: 'Order AUR-SEED-0002 (1 SKU)',
    createdAt: daysAgoIso(8),
  },
  {
    id: 'seed_tx_refund_002',
    type: 'refund',
    amountCents: 12900,
    costCents: 4900,
    orderId: 'seed_order_002',
    orderNumber: 'AUR-SEED-0002',
    userId: 'seed_client_devon',
    actorUid: 'seed_admin_sahar',
    actorEmail: 'mrsahargames0@gmail.com',
    note: 'Refund for AUR-SEED-0002: Switched to ultrawide curved bar',
    createdAt: daysAgoIso(6),
  },
  {
    id: 'seed_tx_payout_001',
    type: 'payout',
    amountCents: 15000,
    costCents: 0,
    staffMemberId: 'staff_elena',
    staffMemberName: 'Elena Vance',
    actorUid: 'seed_admin_sahar',
    actorEmail: 'mrsahargames0@gmail.com',
    note: 'Initial cycle settlement for Elena Vance',
    createdAt: daysAgoIso(5),
  },
  {
    id: 'seed_tx_sale_003',
    type: 'sale',
    amountCents: 68900,
    costCents: 31300,
    orderId: 'seed_order_003',
    orderNumber: 'AUR-SEED-0003',
    userId: 'seed_client_devon',
    actorUid: 'seed_client_devon',
    actorEmail: 'devon.brooks@example.com',
    note: 'Order AUR-SEED-0003 (2 SKUs)',
    createdAt: daysAgoIso(3),
  },
  {
    id: 'seed_tx_sale_004',
    type: 'sale',
    amountCents: 28900,
    costCents: 13200,
    orderId: 'seed_order_004',
    orderNumber: 'AUR-SEED-0004',
    userId: 'seed_admin_sahar',
    actorUid: 'seed_admin_sahar',
    actorEmail: 'mrsahargames0@gmail.com',
    note: 'Order AUR-SEED-0004 (1 SKU)',
    createdAt: daysAgoIso(1),
  },
];

async function runSeed() {
  console.log(`Seeding AURA Commerce into project "${projectId}"...`);

  const batch = db.batch();

  for (const product of SEED_PRODUCTS) {
    const { costCents, ...publicData } = product;
    const prodRef = db.collection('products').doc(product.id);
    const existing = await prodRef.get();
    if (!existing.exists) {
      batch.set(prodRef, {
        ...publicData,
        updatedAt: product.createdAt,
      });
      batch.set(db.collection('productCosts').doc(product.id), {
        productId: product.id,
        costCents,
        updatedAt: product.createdAt,
      });
    }
  }

  const staffRef = db.collection('staffShares').doc('config');
  if (!(await staffRef.get()).exists) {
    batch.set(staffRef, SEED_STAFF_CONFIG);
  }

  for (const user of SEED_USERS) {
    const userRef = db.collection('users').doc(user.uid);
    if (!(await userRef.get()).exists) {
      batch.set(userRef, user);
      batch.set(db.collection('memberDirectory').doc(user.uid), {
        uid: user.uid,
        displayName: user.displayName,
        photoURL: user.photoURL,
        maskedEmail: user.maskedEmail,
        role: user.role,
        status: user.status,
        orderCount: user.orderCount,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      });
    }
  }

  for (const order of SEED_ORDERS) {
    const orderRef = db.collection('orders').doc(order.id);
    if (!(await orderRef.get()).exists) {
      batch.set(orderRef, order);
    }
  }

  for (const tx of SEED_LEDGER) {
    const txRef = db.collection('ledgerTransactions').doc(tx.id);
    if (!(await txRef.get()).exists) {
      batch.set(txRef, tx);
    }
  }

  await batch.commit();
  console.log('Seed complete (idempotent).');
}

runSeed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
