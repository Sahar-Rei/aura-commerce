import { firebaseAuth } from './firebase';

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
  requestId: string;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(status: number, payload: Partial<ApiErrorPayload>, fallbackMessage: string) {
    super(payload.message ?? fallbackMessage);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = payload.code ?? 'API_ERROR';
    this.details = payload.details;
    this.requestId = payload.requestId;
  }
}

interface EnvelopeSuccess<T> {
  ok: true;
  data: T;
}

interface EnvelopeFailure {
  ok: false;
  error: ApiErrorPayload;
}

type ApiEnvelope<T> = EnvelopeSuccess<T> | EnvelopeFailure;

function resolveApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `/api${normalizedPath}`;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  idempotencyKey?: string;
  requireAuth?: boolean;
  forceRefreshToken?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    idempotencyKey,
    requireAuth = true,
    forceRefreshToken = false,
  } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const currentUser = firebaseAuth.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken(forceRefreshToken);
    headers['Authorization'] = `Bearer ${token}`;
  } else if (requireAuth) {
    throw new ApiClientError(401, { code: 'NOT_SIGNED_IN' }, 'Please sign in to continue');
  }

  const response = await fetch(resolveApiUrl(path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let parsed: ApiEnvelope<T> | null = null;
  try {
    parsed = (await response.json()) as ApiEnvelope<T>;
  } catch {
    parsed = null;
  }

  if (!response.ok || !parsed || !parsed.ok) {
    const errPayload = parsed && !parsed.ok ? parsed.error : {};
    throw new ApiClientError(
      response.status,
      errPayload,
      `Request failed with status ${response.status}`,
    );
  }

  return parsed.data;
}

export function createIdempotencyKey(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`;
}
