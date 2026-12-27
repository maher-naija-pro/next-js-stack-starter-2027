import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

import { captureError } from '@/lib/error-log';

export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
    public readonly code: string = 'BAD_REQUEST',
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function apiOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, { status: 200, ...init });
}

export function apiError(
  message: string,
  status: number = 400,
  details?: Record<string, unknown>,
  headers?: HeadersInit,
) {
  return NextResponse.json(
    {
      error: message,
      ...(details ? { details } : {}),
    },
    { status, headers },
  );
}

export function handleApiError(error: unknown, context?: { path?: string; userId?: string }) {
  if (error instanceof ZodError) {
    return apiError('Validation failed', 400, {
      issues: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  if (error instanceof AppError) {
    return apiError(error.message, error.statusCode, { code: error.code });
  }

  void captureError(error, { source: 'route', ...context });
  return apiError('Internal server error', 500);
}
