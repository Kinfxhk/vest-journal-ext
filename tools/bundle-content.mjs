// Bundle the ES-module content script into ONE classic script.
// Chrome blocks `import()` of extension modules from content scripts
// (net::ERR_FAILED / web_accessible_resources denial), which silently kills the UI.
// Bundling removes the runtime module fetch entirely.
//
// Each module becomes a factory: imports -> `const {a,b} = __req('<id>')`,
// `export ` prefixes are stripped, exported names returned as an object.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = resolve(ROOT, 'src/content/main.js');
const OUT = resolve(ROOT, 'src/content/main.bundle.js');

const IMPORT_RE = /^import\s+([\s\S]*?)\s+from\s+['"](\.[^'"]+)['"];?[ \t]*$/gm;
const EXPORT_DECL_RE = /^export\s+(async\s+function|function|const|let|var|class)\s+([A-Za-z0-9_$]+)/gm;
const EXPORT_LIST_RE = /^export\s*\{([\s\S]*?)\};?[ \t]*$/gm;

const id = (abs) => relative(ROOT, abs).split('\\').join('/');

const modules = new Map(); // abs -> { deps:[abs], body, exports:[names] }

function parseModule(abs) {
  if (modules.has(abs)) return;
  const code = readFileSync(abs, 'utf8');
  const deps = [];
  const exportsList = [];

  let body = code.replace(EXPORT_DECL_RE, (_m, kind, name) => {
    exportsList.push(name);
    return `${kind} ${name}`;
  });

  body = body.replace(EXPORT_LIST_RE, (_m, list) => {
    list
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((s) => exportsList.push(s.split(/\s+as\s+/).pop().trim()));
    return '';
  });

  body = body.replace(IMPORT_RE, (_m, clause, spec) => {
    const depAbs = resolve(dirname(abs), spec);
    deps.push(depAbs);
    const named = clause.match(/\{([\s\S]*?)\}/);
    if (named) {
      const names = named[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => s.replace(/\s+as\s+/, ': '));
      return `const { ${names.join(', ')} } = __req(${JSON.stringify(id(depAbs))});`;
    }
    const ns = clause.match(/\*\s+as\s+([A-Za-z0-9_$]+)/);
    if (ns) return `const ${ns[1]} = __req(${JSON.stringify(id(depAbs))});`;
    return `const ${clause.trim()} = __req(${JSON.stringify(id(depAbs))}).default;`;
  });

  if (/^\s*export\s/m.test(body)) throw new Error(`Unhandled export syntax in ${id(abs)}`);
  if (/^\s*import\s/m.test(body)) throw new Error(`Unhandled import syntax in ${id(abs)}`);

  modules.set(abs, { deps, body, exports: [...new Set(exportsList)] });
  for (const dep of deps) parseModule(dep);
}

parseModule(ENTRY);

// post-order emit: dependencies before dependents
const emitted = new Set();
const order = [];
(function visit(abs) {
  if (emitted.has(abs)) return;
  emitted.add(abs);
  for (const dep of modules.get(abs).deps) visit(dep);
  order.push(abs);
})(ENTRY);

const parts = order.map((abs) => {
  const { body, exports: names } = modules.get(abs);
  return `__def(${JSON.stringify(id(abs))}, () => {\n${body}\nreturn { ${names.join(', ')} };\n});`;
});

const out = `// GENERATED FILE — do not edit. Built by tools/bundle-content.mjs from src/content/main.js.
(() => {
const __mods = {};
const __cache = {};
function __def(name, factory) { __mods[name] = factory; }
function __req(name) {
  if (__cache[name]) return __cache[name];
  const factory = __mods[name];
  if (!factory) throw new Error('[Vest Journal Pro] missing module ' + name);
  __cache[name] = factory();
  return __cache[name];
}
${parts.join('\n')}
__req(${JSON.stringify(id(ENTRY))});
})();
`;

writeFileSync(OUT, out);
console.log(`Bundled ${order.length} modules -> ${id(OUT)} (${(out.length / 1024).toFixed(1)} KB)`);
