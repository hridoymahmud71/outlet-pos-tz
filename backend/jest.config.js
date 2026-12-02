/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  // Runs before each test file: points the app at the separate test database.
  setupFiles: ['<rootDir>/tests/setup/env.ts'],
  // Transpile only: `npm run typecheck` already checks types for src and tests.
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.jest.json' }],
  },
  // One test file at a time: every file shares one Postgres test database.
  maxWorkers: 1,
  testTimeout: 30000,
};
