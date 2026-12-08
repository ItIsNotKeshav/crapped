/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Content Security Policy, injected into the built index.html only.
 * (Vite's dev server relies on inline scripts for HMR, which this policy blocks.)
 * PRD: everything same-origin, connect-src 'self'. 'wasm-unsafe-eval' is needed
 * by the ONNX runtime that Transformers.js uses (phase 5).
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function cspPlugin(): Plugin {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cspPlugin()],
  worker: { format: 'es' },
  // deps only reached from workers: pre-bundle them so dev doesn't reload mid-flow
  optimizeDeps: { include: ['@zip.js/zip.js', '@huggingface/transformers'] },
  build: { target: 'es2022' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // ad-hoc model probes; need the downloaded model (npm run fetch-model)
    exclude: ['**/node_modules/**', 'src/**/__scratch__/**'],
  },
});
