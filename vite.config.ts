import react from '@vitejs/plugin-react';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import tsconfigPaths from 'vite-tsconfig-paths';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { interestsPlugin } from './server/interests_plugin';

// https://vitejs.dev/config/
export default defineConfig((env) => {
  const fileEnv = loadEnv(env.mode, process.cwd(), '');
  return {
    plugins:
      env.mode === 'test'
        ? [react(), tsconfigPaths()]
        : [
            react(),
            tsconfigPaths(),
            nodePolyfills(),
            interestsPlugin({
              dir:
                fileEnv.INTERESTS_DIR || '../unguided-processing/sample_files',
              categoriesFile: fileEnv.CATEGORIES_FILE || undefined
            })
          ],
    base: env.mode === 'staging' ? '/geojson-io-staging/' : '/',
    build: {
      outDir: './dist'
    },
    worker: {
      format: 'es',
      plugins: () => [tsconfigPaths()]
    },
    test: {
      dir: './',
      deps: {
        interopDefault: true
      },
      globals: true,
      setupFiles: './test/setup.ts',
      coverage: {
        reporter: ['text', 'json', 'html']
      }
    }
  };
});
