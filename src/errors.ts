import crypto from 'node:crypto';
import type { Response } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorEnvelope, ApiSuccessEnvelope } from './types';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  const payload: ApiSuccessEnvelope<T> = { ok: true, data };
  res.status(statusCode).json(payload);
}

export function sendError(res: Response, err: unknown, requestId?: string): void {
  const resolvedRequestId = requestId ?? crypto.randomUUID();

  if (err instanceof AppError) {
    const payload: ApiErrorEnvelope = {
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        requestId: resolvedRequestId,
      },
    };
    res.status(err.statusCode).json(payload);
    return;
  }

  if (err instanceof ZodError) {
    const payload: ApiErrorEnvelope = {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.flatten(),
        requestId: resolvedRequestId,
      },
    };
    res.status(400).json(payload);
    return;
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  const payload: ApiErrorEnvelope = {
    ok: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message,
      requestId: resolvedRequestId,
    },
  };
  res.status(500).json(payload);
}
