import createError from 'http-errors';
import { Transaction } from 'sequelize';
import { OUTLET_STATUS } from '../../constants/status.constant';
import { AuthContext } from '../../types/express';
import { hashToken, signToken, verifyToken } from '../../utils/jwt.utils';
import { comparePassword, hashPassword } from '../../utils/password.utils';
import { authRepository } from './auth.repository';
import { LoginInput } from './auth.validation';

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
      permissions: new Set(await authRepository.getPermissionCodes(user.id)),
      token_id: record.id,
    };
  }
}

export const authService = new AuthService();
