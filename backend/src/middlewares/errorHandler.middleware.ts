import { NextFunction, Request, Response } from 'express';
import { isHttpError } from 'http-errors';
import { ApiErrorResponse } from '../types/apiResponse.type';
import { requestIdOf } from './requestContext.middleware';

/**
 * Single place that turns errors into the response envelope.
 * Known HTTP errors keep their status and message; anything else is logged
 * and answered with a generic 500 so internals never leak to the client.
 */
export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (isHttpError(err) && err.expose) {
    const body: ApiErrorResponse = { status: err.status, message: err.message };
    const errors = (err as { errors?: unknown }).errors;
    if (Array.isArray(errors)) {
      body.errors = errors.map(String);
    }
    res.status(err.status).json(body);
    return;
  }

  console.error(`Unhandled error (request ${requestIdOf(res)}, ${req.method} ${req.originalUrl.split('?')[0]}):`, err);
  const body: ApiErrorResponse = {
    status: 500,
    message: 'An unexpected error occurred on the server.',
  };
  res.status(500).json(body);
};
