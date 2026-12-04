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
  // A body that is not valid JSON: say so plainly instead of repeating the parser's own wording.
  if (isHttpError(err) && (err as { type?: string }).type === 'entity.parse.failed') {
    const body: ApiErrorResponse = { status: 400, message: 'The request body is not valid JSON.' };
    res.status(400).json(body);
    return;
  }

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
