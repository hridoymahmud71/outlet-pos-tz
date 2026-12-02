import { createHash, randomUUID } from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { ENV_CONFIG } from '../config/env.config';

export interface TokenPayload {
  sub: string; // user id
  outlet_id: number | null;
  jti: string; // user_tokens.id, lets logout revoke the token
}

export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export const signToken = (userId: number, outletId: number | null) => {
  const jti = randomUUID();
  const token = jwt.sign({ sub: String(userId), outlet_id: outletId }, ENV_CONFIG.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: ENV_CONFIG.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    jwtid: jti,
  });
  const { exp } = jwt.decode(token) as { exp: number };
  return { token, jti, expiresAt: new Date(exp * 1000) };
};

/** Throws when the signature is wrong or the token expired. */
export const verifyToken = (token: string): TokenPayload =>
  jwt.verify(token, ENV_CONFIG.JWT_SECRET, { algorithms: ['HS256'] }) as unknown as TokenPayload;
