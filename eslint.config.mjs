import next from 'eslint-config-next';

const config = [
  { ignores: ['.next/**', 'node_modules/**', 'starlight/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**'] },
  ...next,
];

export default config;
