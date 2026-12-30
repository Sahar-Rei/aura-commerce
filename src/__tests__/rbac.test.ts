import http from 'node:http';
import { describe, expect, it } from 'vitest';
import { createApiApp } from '../app';
import { COLLECTIONS } from '../constants';
import type { VerifiedTokenPayload } from '../middleware/auth';
import { createInMemoryFirestore } from './inMemoryFirestore';

async function sendAppRequest(
  app: ReturnType<typeof createApiApp>,
  params: {
    method: string;
    path: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  },
): Promise<{ status: number; json: Record<string, unknown> }> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Failed to bind test server');
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(params.headers ?? {}),
    };
    if (params.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (params.token) {
      headers['Authorization'] = `Bearer ${params.token}`;
    }

    const response = await fetch(`http://127.0.0.1:${address.port}${params.path}`, {
      method: params.method,
      headers,
      body: params.body !== undefined ? JSON.stringify(params.body) : undefined,
    });
    const json = (await response.json()) as Record<string, unknown>;
    return { status: response.status, json };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const TOKEN_FIXTURES: Record<string, VerifiedTokenPayload> = {
  'token-admin-exact': {
    uid: 'uid-admin',
    email: 'mrsahargames0@gmail.com',
    email_verified: true,
    name: 'Sahar Admin',
    role: 'admin',
  },
  'token-admin-mixed-case': {
    uid: 'uid-admin-case',
    email: '  MRSAHARGAMES0@GMAIL.COM ',
    email_verified: true,
    name: 'Sahar Uppercase',
  },
  'token-admin-unverified': {
    uid: 'uid-admin-unverified',
    email: 'mrsahargames0@gmail.com',
    email_verified: false,
    name: 'Spoofed Unverified',
    role: 'admin',
  },
  'token-client': {
    uid: 'uid-client-1',
    email: 'buyer@example.com',
    email_verified: true,
    name: 'Regular Buyer',
    role: 'client',
  },
  'token-tampered-claim': {
    uid: 'uid-attacker',
    email: 'attacker@evil.com',
    email_verified: true,
    name: 'Attacker',
    role: 'admin', // Even if claim says admin, email is NOT allowlisted!
  },
};

function createTestHarness() {
  const db = createInMemoryFirestore();
  const app = createApiApp({
    db,
    authDeps: {
      verifyIdToken: async (token) => {
        const found = TOKEN_FIXTURES[token];
        if (!found) throw new Error('Invalid token');
        return found;
      },
      getUserDoc: async (uid) => {
        const snap = await db.collection(COLLECTIONS.USERS).doc(uid).get();
        if (!snap.exists) return null;
        const data = snap.data();
        return {
          role: data?.['role'] === 'admin' || data?.['role'] === 'client' ? data['role'] : undefined,
          status:
            data?.['status'] === 'active' || data?.['status'] === 'suspended'
              ? data['status']
              : undefined,
        };
      },
    },
  });
  return { db, app };
}

describe('Strict RBAC & Allowlist Enforcement', () => {
  it('provisions admin ONLY for verified mrsahargames0@gmail.com (case-insensitive) and client for all others', async () => {
    const { app } = createTestHarness();

    const adminRes = await sendAppRequest(app, {
      method: 'POST',
      path: '/api/users/sync',
      token: 'token-admin-mixed-case',
    });
    expect(adminRes.status).toBe(200);
    expect((adminRes.json['data'] as { isAdmin: boolean; user: { role: string } }).isAdmin).toBe(true);
    expect((adminRes.json['data'] as { user: { role: string } }).user.role).toBe('admin');

    const unverifiedRes = await sendAppRequest(app, {
      method: 'POST',
      path: '/api/users/sync',
      token: 'token-admin-unverified',
    });
    expect(unverifiedRes.status).toBe(200);
    expect((unverifiedRes.json['data'] as { isAdmin: boolean }).isAdmin).toBe(false);
    expect((unverifiedRes.json['data'] as { user: { role: string } }).user.role).toBe('client');

    const tamperedRes = await sendAppRequest(app, {
      method: 'POST',
      path: '/api/users/sync',
      token: 'token-tampered-claim',
    });
    expect(tamperedRes.status).toBe(200);
    expect((tamperedRes.json['data'] as { isAdmin: boolean }).isAdmin).toBe(false);
    expect((tamperedRes.json['data'] as { user: { role: string } }).user.role).toBe('client');
  });

  it('returns 403 Forbidden to non-admins on all admin-only endpoints even with tampered claim or Firestore doc', async () => {
    const { db, app } = createTestHarness();

    // Tamper Firestore directly to simulate privilege escalation attempt by non-allowlisted email
    await db.collection(COLLECTIONS.USERS).doc('uid-attacker').set({
      uid: 'uid-attacker',
      email: 'attacker@evil.com',
      role: 'admin',
      status: 'active',
    });

    const productPayload = {
      sku: 'AUR-TEST-1',
      title: 'Unauthorized Product',
      description: 'Should be rejected with 403 Forbidden',
      priceCents: 10000,
      costCents: 5000,
      category: 'Audio',
      stock: 5,
      imageUrls: ['https://example.com/img.png'],
      active: true,
    };

    const checks = [
      sendAppRequest(app, {
        method: 'POST',
        path: '/api/products',
        token: 'token-tampered-claim',
        body: productPayload,
      }),
      sendAppRequest(app, {
        method: 'PUT',
        path: '/api/staff-shares',
        token: 'token-client',
        body: { members: [] },
      }),
      sendAppRequest(app, {
        method: 'POST',
        path: '/api/staff-shares/payouts',
        token: 'token-client',
        headers: { 'Idempotency-Key': 'payout-client-attempt-1' },
        body: { staffMemberId: 'staff_1' },
      }),
      sendAppRequest(app, {
        method: 'GET',
        path: '/api/analytics',
        token: 'token-tampered-claim',
      }),
      sendAppRequest(app, {
        method: 'POST',
        path: '/api/orders/order_123/refund',
        token: 'token-client',
        body: { reason: 'Attempted client refund' },
      }),
      sendAppRequest(app, {
        method: 'PATCH',
        path: '/api/users/uid-client-1/status',
        token: 'token-client',
        body: { status: 'suspended' },
      }),
    ];

    const responses = await Promise.all(checks);
    for (const res of responses) {
      expect(res.status).toBe(403);
      expect(res.json['ok']).toBe(false);
      expect((res.json['error'] as { code: string }).code).toBe('FORBIDDEN');
    }
  });

  it('allows verified allowlisted admin to create products and hides COGS from public GET /api/products', async () => {
    const { app } = createTestHarness();

    await sendAppRequest(app, {
      method: 'POST',
      path: '/api/users/sync',
      token: 'token-admin-exact',
    });

    const createRes = await sendAppRequest(app, {
      method: 'POST',
      path: '/api/products',
      token: 'token-admin-exact',
      body: {
        sku: 'AUR-STUDIO-99',
        title: 'Studio Acoustic Panel',
        description: 'Broadband bass trap and acoustic absorber for mixing rooms.',
        priceCents: 18000,
        costCents: 6500,
        category: 'Audio',
        stock: 10,
        imageUrls: ['https://example.com/panel.jpg'],
        active: true,
      },
    });
    expect(createRes.status).toBe(201);

    // Public request omits costCents
    const publicList = await sendAppRequest(app, {
      method: 'GET',
      path: '/api/products',
    });
    expect(publicList.status).toBe(200);
    const publicProducts = (publicList.json['data'] as { products: Array<Record<string, unknown>> })
      .products;
    expect(publicProducts).toHaveLength(1);
    expect(publicProducts[0]?.['costCents']).toBeUndefined();

    // Admin request includes costCents
    const adminList = await sendAppRequest(app, {
      method: 'GET',
      path: '/api/products',
      token: 'token-admin-exact',
    });
    const adminProducts = (adminList.json['data'] as { products: Array<Record<string, unknown>> })
      .products;
    expect(adminProducts[0]?.['costCents']).toBe(6500);
  });

  it('masks member emails for clients and exposes full emails only to admin', async () => {
    const { app } = createTestHarness();

    await sendAppRequest(app, {
      method: 'POST',
      path: '/api/users/sync',
      token: 'token-admin-exact',
    });
    await sendAppRequest(app, {
      method: 'POST',
      path: '/api/users/sync',
      token: 'token-client',
    });

    const clientDir = await sendAppRequest(app, {
      method: 'GET',
      path: '/api/users',
      token: 'token-client',
    });
    expect(clientDir.status).toBe(200);
    const clientMembers = (clientDir.json['data'] as { members: Array<Record<string, unknown>> })
      .members;
    expect(clientMembers.length).toBe(2);
    expect(clientMembers[0]?.['email']).toBeUndefined();
    expect(clientMembers[0]?.['maskedEmail']).toBeTruthy();

    const adminDir = await sendAppRequest(app, {
      method: 'GET',
      path: '/api/users',
      token: 'token-admin-exact',
    });
    const adminMembers = (adminDir.json['data'] as { members: Array<Record<string, unknown>> })
      .members;
    expect(adminMembers.some((m) => m['email'] === 'buyer@example.com')).toBe(true);
  });
});
