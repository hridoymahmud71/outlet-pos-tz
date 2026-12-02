import { Op } from 'sequelize';
import * as yup from 'yup';
import { sequelize } from '../config/database.config';
import { SYSTEM_ROLE } from '../constants/permissions.constant';
import { Role, User, UserRole } from '../models';
import { hashPassword, PASSWORD_RULES } from '../utils/password.utils';
import { SLUG_PATTERN } from '../utils/slug.utils';
import { parseArgs, promptHidden } from './cli.utils';

/**
 * Creates an HQ user with the system "Super Admin" role.
 *
 *   npm run admin:create -- --name "Jane Doe" --email jane@example.com --username jane
 *
 * The password is read from ADMIN_PASSWORD if set, otherwise prompted (hidden).
 * It is never accepted as a command-line argument, so it can't end up in shell history.
 */
const schema = yup.object({
  name: yup.string().trim().required('--name is required').max(120),
  email: yup.string().trim().lowercase().required('--email is required').email('--email is invalid').max(254),
  username: yup
    .string()
    .trim()
    .lowercase()
    .required('--username is required')
    .matches(SLUG_PATTERN, '--username must be lowercase letters/digits joined by "-"')
    .max(60),
  password: yup
    .string()
    .required('password is required')
    .min(PASSWORD_RULES.MIN_LENGTH, `password must be at least ${PASSWORD_RULES.MIN_LENGTH} characters`)
    .max(PASSWORD_RULES.MAX_LENGTH),
});

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const asString = (value: string | true | undefined) => (typeof value === 'string' ? value : undefined);

  const password = process.env.ADMIN_PASSWORD ?? (await promptHidden('Password for the new admin: '));
  const input = await schema.validate(
    {
      name: asString(args.name),
      email: asString(args.email),
      username: asString(args.username),
      password,
    },
    { abortEarly: false }
  );

  const transaction = await sequelize.transaction();
  try {
    const role = await Role.findOne({
      where: { slug: SYSTEM_ROLE.SUPER_ADMIN.slug, outlet_id: null },
      transaction,
    });
    if (!role) throw new Error('Super Admin role not found. Run "npm run migrate:up" first.');

    const clash = await User.findOne({
      where: { [Op.or]: [{ email: input.email }, { username: input.username }] },
      transaction,
    });
    if (clash) throw new Error('A user with that email or username already exists.');

    const user = await User.create(
      {
        outlet_id: null,
        name: input.name,
        username: input.username,
        email: input.email,
        password_hash: await hashPassword(input.password),
      },
      { transaction }
    );
    await UserRole.create({ user_id: user.id, role_id: role.id, assigned_by: null }, { transaction });
    await transaction.commit();
    console.log(`Super Admin created: ${user.username} <${user.email}>`);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

main()
  .catch((error) => {
    const message =
      error instanceof yup.ValidationError ? error.errors.join('\n  ') : (error as Error).message;
    console.error(`Could not create admin:\n  ${message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
