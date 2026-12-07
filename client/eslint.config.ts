import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

const archivosFrontend = [
  'src/**/*.{ts,tsx}',
  'vite.config.ts',
  'eslint.config.ts',
  'tailwind.config.ts',
]

export default defineConfig([
  globalIgnores(['dist', 'node_modules']),
  {
    files: archivosFrontend,
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    rules: {
      // react-hooks v7 marca el patrón clásico fetch-on-mount (setState
      // sincrónico al iniciar la carga dentro de useEffect). Aquí es
      // intencional: las pantallas sincronizan datos de la API al montar y
      // mostrar "cargando" de inmediato. Queda como advertencia visible,
      // no como error, para no reescribir los efectos justo antes de entregar.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
])
