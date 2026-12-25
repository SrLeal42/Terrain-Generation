import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import boundaries from 'eslint-plugin-boundaries';

const FORBIDDEN_MATH_METHODS = [
  'sin', 'cos', 'tan',
  'asin', 'acos', 'atan', 'atan2',
  'sinh', 'cosh', 'tanh',
  'asinh', 'acosh', 'atanh',
  'pow', 'exp', 'expm1',
  'log', 'log10', 'log2', 'log1p',
  'cbrt', 'hypot', 'random',
];

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**'],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,


  {
    files: ['src/**/*.{ts,tsx}', 'tools/**/*.{ts,tsx}'],
    plugins: {
      boundaries,
    },
    settings: {
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          project: './tsconfig.json',
        },
      },
      'boundaries/elements': [
        { type: 'core-math', pattern: 'src/core/math' },
        { type: 'core-params', pattern: 'src/core/params' },
        { type: 'core-gen', pattern: 'src/core/generation' },
        { type: 'core-query', pattern: 'src/core/query' },
        { type: 'core', pattern: 'src/core' },
        { type: 'contracts', pattern: 'src/contracts' },
        { type: 'workers', pattern: 'src/workers' },
        { type: 'engine', pattern: 'src/engine' },
        { type: 'ui', pattern: 'src/ui' },
        { type: 'app', pattern: 'src/app' },
        { type: 'map-viewer-draw', pattern: 'tools/map-viewer/draw' },
        { type: 'map-viewer', pattern: 'tools/map-viewer' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            {
              from: { element: { type: 'core-math' } },
              allow: { to: { element: { type: 'core-math' } } },
            },
            {
              from: { element: { type: 'core-params' } },
              allow: { to: { element: { types: ['core-params', 'core-math'] } } },
            },
            {
              from: { element: { type: 'core-gen' } },
              allow: { to: { element: { types: ['core-gen', 'core-math', 'core-params', 'core'] } } },
            },
            {
              from: { element: { type: 'core-query' } },
              allow: {
                to: { element: { types: ['core-query', 'core-math', 'core-params', 'core-gen', 'core'] } },
              },
            },
            {
              from: { element: { type: 'core' } },
              allow: { to: { element: { types: ['core', 'core-math', 'core-params', 'core-gen', 'core-query'] } } },
            },
            {
              from: { element: { type: 'contracts' } },
              allow: { to: { element: { types: ['contracts', 'core-math', 'core-params', 'core-query', 'core'] } } },
            },
            {
              from: { element: { type: 'workers' } },
              allow: {
                to: {
                  element: {
                    types: ['workers', 'contracts', 'core', 'core-math', 'core-params', 'core-gen', 'core-query'],
                  },
                },
              },
            },
            {
              from: { element: { type: 'engine' } },
              allow: {
                to: {
                  element: {
                    types: [
                      'engine', 'workers', 'contracts',
                      'core', 'core-math', 'core-params', 'core-gen', 'core-query',
                    ],
                  },
                },
              },
            },
            {
              from: { element: { type: 'ui' } },
              allow: { to: { element: { types: ['ui', 'contracts', 'core-params', 'map-viewer-draw'] } } },
            },
            {
              from: { element: { type: 'map-viewer-draw' } },
              allow: { to: { element: { types: ['map-viewer-draw', 'contracts', 'core-params', 'core-math'] } } },
            },
            {
              from: { element: { type: 'map-viewer' } },
              allow: {
                to: {
                  element: {
                    types: [
                      'map-viewer', 'map-viewer-draw', 'contracts',
                      'core', 'core-math', 'core-params', 'core-gen', 'core-query',
                    ],
                  },
                },
              },
            },
            {
              from: { element: { type: 'app' } },
              allow: {
                to: {
                  element: {
                    types: ['app', 'ui', 'engine', 'contracts', 'core-params', 'core-math', 'core'],
                  },
                },
              },
            },
          ],
        },
      ],
    },
  },


  {
    files: ['src/core/**/*.ts', 'src/contracts/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@babylonjs/*', 'react', 'react-*'], message: 'core/contracts não podem importar Babylon ou React.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'window', 'document', 'navigator', 'HTMLElement', 'HTMLCanvasElement', 'localStorage', 'sessionStorage',
      ],
    },
  },
  {
    files: ['src/workers/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@babylonjs/*', 'react', 'react-*'], message: 'workers não podem importar Babylon ou React.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@babylonjs/*'], message: 'ui não pode importar BabylonJS ou Havok.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-*'], message: 'engine não pode importar React.' },
          ],
        },
      ],
    },
  },


  {
    files: ['src/core/generation/**/*.ts', 'src/core/query/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...FORBIDDEN_MATH_METHODS.map((property) => ({
          object: 'Math',
          property,
          message: `Math.${property} é proibido em geração/consulta por determinismo cross-browser. Use @core/math.`,
        })),
        {
          object: 'Date',
          property: 'now',
          message: 'Date.now() é proibido em código determinístico.',
        },
        {
          object: 'performance',
          property: 'now',
          message: 'performance.now() é proibido em código determinístico.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'BinaryExpression[operator="**"]',
          message: 'Operador ** é proibido em código determinístico (equivale a Math.pow).',
        },
        {
          selector: 'NewExpression[callee.name="Date"]',
          message: 'new Date() é proibido em código determinístico.',
        },
      ],
    },
  },
);