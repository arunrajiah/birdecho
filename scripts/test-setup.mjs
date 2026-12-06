// Test bootstrap for `pnpm test` (node:test, no extra dependencies).
// - resolves the app's extensionless TypeScript imports
// - swaps native-only modules for stubs so adapters can run under Node
// - lets bundled images be required (Metro turns them into asset ids)
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve as resolvePath } from 'node:path';

const stubUrl = (file) => pathToFileURL(resolvePath(import.meta.dirname, '../tests/stubs', file)).href;

const STUBS = {
  secureStorage: stubUrl('secureStorage.ts'),
};

const PACKAGE_STUBS = {
  'react-native': stubUrl('reactNative.ts'),
};

// The app's modules are ES modules, which have no require(); only images are required at load time.
globalThis.require ??= (id) => {
  if (/\.(png|jpe?g|gif|webp)$/i.test(id)) return id;
  throw new Error(`require('${id}') is not available in tests`);
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (PACKAGE_STUBS[specifier]) return { url: PACKAGE_STUBS[specifier], shortCircuit: true };
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      const stub = STUBS[specifier.split('/').pop()];
      if (stub) return { url: stub, shortCircuit: true };
      const base = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
      for (const ext of ['.ts', '.tsx', '/index.ts']) {
        if (existsSync(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
