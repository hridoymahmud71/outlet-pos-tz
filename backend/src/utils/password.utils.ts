import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

export const hashPassword = (plain: string): Promise<string> =>
  bcrypt.hash(plain, BCRYPT_ROUNDS);

export const comparePassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash);

/** Minimum rules shared by the admin CLI, the demo seed and (later) the users API. */
export const PASSWORD_RULES = {
  MIN_LENGTH: 8,
  MAX_LENGTH: 72, // bcrypt ignores bytes beyond 72
} as const;
