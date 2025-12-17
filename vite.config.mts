/// <reference types="vitest/config" />
import { defineConfig } from 'vitest/config';
import { cpSync } from 'fs';
import { join } from 'path';

export default defineConfig({
  test: {
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      exclude: [
        'node_modules/',
        'dist/',
        '**/*.config.ts',
        '**/*.config.mts',
        '**/*.d.ts',
        '**/generated/**',
      ],
    },
  },
  build: {
    ssr: true,
    outDir: 'dist',
    rollupOptions: {
      input: 'src/index.ts',
      output: {
        format: 'es',
        entryFileNames: 'index.js',
      },
    },
    sourcemap: true,
  },
  plugins: [
    {
      name: 'copy-schema',
      closeBundle() {
        const srcDir = join(process.cwd(), 'src', 'schema');
        const distDir = join(process.cwd(), 'dist', 'schema');
        cpSync(srcDir, distDir, { recursive: true });
      },
    },
  ],
});
