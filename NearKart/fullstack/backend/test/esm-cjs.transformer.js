const crypto = require('node:crypto');
const fs = require('node:fs');
const ts = require('typescript');

const TRANSFORMER_HASH = crypto
  .createHash('sha256')
  .update(fs.readFileSync(__filename))
  .digest('hex');

/**
 * Minimal Jest transformer that compiles ESM-only dependencies (e.g., NestJS 12)
 * to CommonJS so Jest 30 + ts-jest run cleanly on Node 22 without extra packages.
 */
module.exports = {
  getCacheKey(sourceText, sourcePath, options) {
    return crypto
      .createHash('sha256')
      .update(TRANSFORMER_HASH)
      .update(sourceText)
      .update(sourcePath)
      .update(options.configString || '')
      .digest('hex');
  },
  process(sourceText, sourcePath) {
    // Convert import.meta.url and top-level `const require = createRequire(...)`
    // (used by NestJS 12 ESM helpers) before CJS transpilation.
    const normalized = sourceText
      .replace(/\bconst\s+require\s*=\s*createRequire\s*\([^)]*\)\s*;?/g, '')
      .replaceAll('import.meta.url', "require('node:url').pathToFileURL(__filename).href");
    const result = ts.transpileModule(normalized, {
      fileName: sourcePath,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
        allowJs: true,
      },
    });
    return {
      code: result.outputText,
      map: result.sourceMapText,
    };
  },
};
