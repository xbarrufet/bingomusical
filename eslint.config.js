// Configuració plana d'ESLint. Regles recomanades; les que fan soroll al codi existent són `warn`.
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['node_modules/**', 'public/vendor/**', 'tools/**', 'data/**', 'openspec/**', '.agents/**', 'ux-captures/**'] },
  js.configs.recommended,
  {
    // Servidor, funció de Vercel i tests: Node amb CommonJS.
    files: ['server.js', 'server/**/*.js', 'api/**/*.js', 'scripts/**/*.js', 'eslint.config.js'],
    languageOptions: { sourceType: 'commonjs', ecmaVersion: 2023, globals: { ...globals.node } },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-useless-assignment': 'warn',
      'no-regex-spaces': 'warn'
    }
  },
  {
    // Frontend: mòduls ES natius (`public/js`, carregats des d'index.html) i service workers clàssics.
    files: ['public/**/*.js'],
    languageOptions: {
      sourceType: 'module',
      ecmaVersion: 2023,
      globals: { ...globals.browser, ...globals.serviceworker, qrcode: 'readonly', jsQR: 'readonly' }
    },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-undef': 'error',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-useless-assignment': 'warn',
      'no-regex-spaces': 'warn'
    }
  }
];
