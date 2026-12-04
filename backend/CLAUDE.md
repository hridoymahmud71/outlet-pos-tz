# Backend — OutletPOS API

Express 4 + TypeScript 5.9 + Sequelize 6 + PostgreSQL. Follows the house conventions below (class-based layers, decorators, yup, http-errors, response envelope, raw-SQL migrations).

## Commands
`npm run dev` (tsx watch, port 4000) · `npm run typecheck` · `npm run build` · `npm start` · `npm run format`

## Structure (modular)
- `src/modules/<name>/`: `<name>.route.ts`, `.controller.ts`, `.service.ts`, `.repository.ts`, `.validation.ts`, `.types.ts`, plus `.events.ts` (publishers) and `.listeners.ts` (subscribers) when needed.
- `src/models/`: all Sequelize models, kept central because associations cross modules.
- `src/config/`, `src/constants/`, `src/middlewares/`, `src/decorators/`, `src/events/`, `src/utils/`, `src/scripts/`, `src/db/` (migrator). SQL migrations: `migrations/` (outside `src/`).
- File names: camelCase + layer suffix (`outletInventory.repository.ts`). Classes PascalCase; constants `UPPER_SNAKE` objects `as const`.

## Layer rules
- **Routes:** one line each, using `ROUTES` constants and `asyncHandler(controller.method.bind(controller))`.
- **Controllers:** class with a module-level instance. Read the request, call the service, send the envelope. **No try/catch.** Errors go to the global `errorHandler`.
- **Auth and validation are method decorators** on controller methods, written top to bottom in this order:
  `@Authenticated()` → `@RequirePermission(PERMISSION.X)` → `@OutletScope()` → `@ValidateParams` / `@ValidateQuery` / `@ValidateRequest` (yup).
- **Services:** business rules. Throw `createError(status, message)` from `http-errors`.
- **Repositories:** the only layer that touches Sequelize/SQL. A module never queries another module's tables; it calls that module's service or reacts to its events.

## API docs (Swagger)
- One Swagger UI for all modules at `/api-docs`; the spec's server is `/api/v1`, so YAML paths are written **without** the prefix (`/auth/login`).
- Routes: modules declare relative paths in `ROUTES` (`'/auth/login'`); the `/api/v1` prefix is mounted once in `routes.ts`. A future v2 is a new router.
- Hand-written OpenAPI YAML per module: `src/modules/<m>/<m>.swagger.yaml` (top-level `paths:`). UI at `/api-docs`, JSON at `/api-docs.json`.
- **Every endpoint ships with its YAML in the same commit** as its route. Reuse the shared components in `config/swagger.config.ts` (`$ref: '#/components/responses/Unauthorized'`, `parameters/IdempotencyKey`, `OutletSlug`, `Page`, `Limit`, `schemas/PaginationMeta`); add a tag in that file for a new module.
- Mark protected routes with `security: [{ bearerAuth: [] }]` and name the required permission in the description.
- `npm run build` copies the YAML into `dist/` (`scripts/copy-swagger.js`).

## Tests
- Runner: **Jest + ts-jest + supertest** against the Express app and a real Postgres (no DB mocks). Files: `tests/integration/*.test.ts`, helpers in `tests/helpers/` (`factory.ts` builds admins, outlets, managers, roles, staff). The test-stack choice was made by the user, see the README.
- `npm test` drops/recreates a **separate** database (`<DB_NAME>_e2e`, override with `TEST_DB_NAME`), applies all migrations, then runs Jest. `npm run test:run` skips the reset; `npm run test:watch` watches. `tests/setup/env.ts` (Jest `setupFiles`) refuses any DB name that is not clearly a test DB.
- Jest only transpiles (`isolatedModules`); `npm run typecheck` is what type-checks tests.
- **Every module ships with its tests in the same commit** (happy path, permission/scope failures, validation, conflicts). Each test file creates its own data with unique names (`uid()`) and closes the pool in `afterAll`. Files run one at a time (`maxWorkers: 1`) because they share one database.

## Database
- Schema changes are raw-SQL Umzug migrations in `backend/migrations/YYYY-MM/DD/YYYY-MM-DD-NNN-name.sql` + `.down.sql` (outside `src/`), each in a transaction; create with `npm run migrate:create -- name`. Never `sequelize.sync()`. Never edit an applied migration: add a new one.
- Keep migrations identical in effect to `../schema-design/schema.sql` / `indexing.sql`. Change both together.
- Models: `class X extends Model<InferAttributes, InferCreationAttributes>` with **`declare`** fields (never class fields: they shadow Sequelize getters), snake_case attribute names, `X.init({...}, { tableName, underscored: true })`, `static associate(models)`; register in `src/models/index.ts`.
- BIGINT → JS number (pg type parser in `database.config.ts`); NUMERIC money stays a string → `toCents`/`fromCents` (`utils/money.utils.ts`).
- Use named scopes for "current" rows (`Product.scope('current')`). No `defaultScope`.

## Sales & stock (correctness-critical)
- One transaction per sale or void, at READ COMMITTED.
- Decrement stock with a conditional update: `quantity = quantity - :q WHERE … AND quantity >= :q`. 0 rows → 409.
- Lock order is always: inventory rows sorted by product id, **then** the receipt counter (taken last).
- Receipt number: `UPDATE outlet_receipt_counters SET last_number = last_number + 1 … RETURNING`.
- Idempotency: `UNIQUE (outlet_id, idempotency_key)`; a repeated key returns the original sale.
- Prices come from the server (`price_override ?? base_price`); never trust client prices.

## Events
- Publish only after commit: `transaction.afterCommit(() => eventBus.publish(...))`. Use the versioned envelope in `src/events/eventTypes.ts`.
- Invariants stay in the transaction; side effects (audit, summary, low-stock, SSE, cache) go in listeners.
- Listeners must be idempotent and must never throw into the request.

## Don'ts
- Don't upgrade TypeScript to 7: decorators depend on `experimentalDecorators` / `emitDecoratorMetadata`.
- Don't leak internal error messages. 500s are generic.
- Don't add DELETE endpoints for outlets or products (use status). Don't index `quantity` or `last_number` (keeps HOT updates).
