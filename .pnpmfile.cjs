// typescript-eslint needs the JS API of TypeScript 6, but `typescript` here is TypeScript 7,
// which only ships tsc. The packages below get TypeScript 6 as their own dependency;
// tsc and `pnpm typecheck` still use TypeScript 7.
// Remove this file once typescript-eslint supports TypeScript 7
// (https://github.com/typescript-eslint/typescript-eslint/issues/10940).
const TS6 = 'npm:@typescript/typescript6@6.0.2';

module.exports = {
  hooks: {
    readPackage(pkg) {
      const needsTs6 =
        pkg.name === 'typescript-eslint' ||
        pkg.name === 'ts-api-utils' ||
        pkg.name?.startsWith('@typescript-eslint/');
      if (needsTs6 && pkg.peerDependencies?.typescript) {
        delete pkg.peerDependencies.typescript;
        pkg.dependencies = { ...pkg.dependencies, typescript: TS6 };
      }
      return pkg;
    },
  },
};
