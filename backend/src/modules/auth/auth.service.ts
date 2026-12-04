import createError from 'http-errors';
import { Transaction } from 'sequelize';
import { MemoryCache } from '../../cache/cache.service';
import { OUTLET_STATUS } from '../../constants/status.constant';
import { AuthContext } from '../../types/express';
import { hashToken, signToken, verifyToken } from '../../utils/jwt.utils';
import { comparePassword, hashPassword } from '../../utils/password.utils';
import { authRepository } from './auth.repository';
import { LoginInput } from './auth.validation';

/**
 * Permissions of a user, kept for a short time so each request does not query the
 * database. Own cache instance, so report entries can never push permissions out.
 * Only the request check uses it: rules such as no-escalation always read the database.
 */
const PERMISSION_TTL_SECONDS = 60;
const permissionCache = new MemoryCache(5000);
// Bumped on every clear. A load that started before a clear must not store its answer.
let permissionGeneration = 0;

/** Called when roles, role permissions or a user's roles change. */
export const clearPermissionCache = () => {
  permissionGeneration += 1;
  permissionCache.clear();
};

// Compared against when the user does not exist, so response time never reveals valid logins.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword('not-a-real-password'));

class AuthService {
  async login({ identifier, password }: LoginInput) {
    const user = await authRepository.findUserForLogin(identifier);
    const passwordOk = await comparePassword(
      password,
      user?.password_hash ?? (await getDummyHash())
    );
    if (!user || !passwordOk) throw createError(401, 'Invalid credentials');
    if (!user.is_active) throw createError(403, 'Account is disabled');
    if (user.outlet?.status === OUTLET_STATUS.CLOSED) {
      throw createError(403, 'This outlet is closed');
    }

    const { token, jti, expiresAt } = signToken(user.id, user.outlet_id);
    await authRepository.createToken({
      id: jti,
      user_id: user.id,
      token_hash: hashToken(token),
      expires_at: expiresAt,
    });
    await authRepository.touchLastLogin(user.id);

    return { token, expires_at: expiresAt, ...(await this.profile(user.id)) };
  }

  /** Permission codes of one user (used by other modules to apply the no-escalation rule). */
  getPermissionCodes(userId: number) {
    return authRepository.getPermissionCodes(userId);
  }

  /** Ends every session of the given users (deactivation, password reset, outlet closed). */
  revokeSessions(userIds: number[], transaction?: Transaction) {
    return authRepository.deleteTokensForUsers(userIds, transaction);
  }

  async logout(tokenId: string) {
    await authRepository.deleteToken(tokenId);
  }

  /** Profile + permissions for the current user (used by login and GET /auth/me). */
  async profile(userId: number) {
    const user = await authRepository.findActiveUserById(userId);
    if (!user) throw createError(401, 'Invalid or expired token');
    const [permissions, roles] = await Promise.all([
      authRepository.getPermissionCodes(userId),
      authRepository.getRoles(userId),
    ]);
    const outlet = user.outlet;
    return {
      user: {
        username: user.username,
        name: user.name,
        email: user.email,
        outlet: outlet
          ? { slug: outlet.slug, name: outlet.name, status: outlet.status }
          : null,
        roles,
      },
      permissions,
    };
  }

  /** Validates the Bearer header and returns who is calling. Used by Authenticated. */
  async authenticate(header: string | undefined): Promise<AuthContext> {
    if (!header?.startsWith('Bearer '))
      throw createError(401, 'Authorization token required');
    const token = header.slice('Bearer '.length).trim();

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw createError(401, 'Invalid or expired token');
    }

    const record = await authRepository.findToken(payload.jti);
    if (
      !record ||
      record.user_id !== Number(payload.sub) ||
      record.token_hash !== hashToken(token) ||
      record.expires_at.getTime() < Date.now()
    ) {
      throw createError(401, 'Invalid or expired token');
    }

    const user = await authRepository.findActiveUserById(record.user_id);
    if (!user || !user.is_active)
      throw createError(401, 'Invalid or expired token');
    const outlet = user.outlet;
    if (outlet?.status === OUTLET_STATUS.CLOSED)
      throw createError(403, 'This outlet is closed');

    return {
      user: {
        id: user.id,
        outlet_id: user.outlet_id,
        name: user.name,
        username: user.username,
        email: user.email,
        outlet_status: outlet?.status ?? null,
      },
      permissions: new Set(await this.cachedPermissionCodes(user.id)),
      token_id: record.id,
    };
  }

  private async cachedPermissionCodes(userId: number) {
    const key = `user:${userId}`;
    const hit = permissionCache.get<string[]>(key);
    if (hit) return hit;
    const generation = permissionGeneration;
    const codes = await authRepository.getPermissionCodes(userId);
    if (generation === permissionGeneration) {
      permissionCache.set(key, codes, PERMISSION_TTL_SECONDS);
    }
    return codes;
  }
}

export const authService = new AuthService();
