import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { ENV_CONFIG } from '../config/env.config';

export const REQUEST_ID_HEADER = 'X-Request-Id';
/** A caller's own id is only reused when it is short and plain, so it can never forge a log line. */
const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;

/** The id a request was given, for log lines and error reports. */
export const requestIdOf = (res: Response): string => String(res.locals.requestId ?? '-');

/**
 * Gives every request an id (returned in the X-Request-Id header) and writes one JSON log line when it ends:
 * method, path, status, duration, client IP and signed-in user. It never logs the query string, body or
 * Authorization header, since they can hold search terms, passwords or tokens. Silent under test, and the
 * health check is not logged (hosts call it every few seconds).
 */
export const requestContext = (req: Request, res: Response, next: NextFunction) => {
  const incoming = req.get(REQUEST_ID_HEADER);
  const id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  res.locals.requestId = id;
  res.setHeader(REQUEST_ID_HEADER, id);

  if (ENV_CONFIG.NODE_ENV !== 'test') {
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      // originalUrl keeps the full path whatever router handled it; the query string is cut off.
      const path = req.originalUrl.split('?')[0];
      if (path.endsWith('/health')) return;
      const line = {
        time: new Date().toISOString(),
        id,
        method: req.method,
        path,
        status: res.statusCode,
        ms: Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6),
        ip: req.ip,
        user: req.auth?.user.id ?? null,
      };
      console.log(JSON.stringify(line));
    });
  }
  next();
};
