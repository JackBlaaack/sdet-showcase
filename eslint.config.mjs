import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      'clients/generated/',
      'playwright-report/',
      'test-results/',
      'allure-*/',
    ],
  },
  ...tseslint.configs.recommended,
  { files: ['src/**/tests/**/*.spec.ts'], ...playwright.configs['flat/recommended'] },
  {
    // Practice stubs that still throw "Not implemented" do not use their parameters yet.
    files: ['algo/**/*.ts'],
    rules: { '@typescript-eslint/no-unused-vars': 'off' },
  },
);
