#!/usr/bin/env node
/**
 * Step 1 Discovery Helper using @babel/parser
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const babelParser = require('@babel/parser');

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// 1. Parse RoleDefinitions from src/utils/roleCatalog.ts
const roleSrc = read('src/utils/roleCatalog.ts');
const roleAst = babelParser.parse(roleSrc, { sourceType: 'module', plugins: ['typescript'] });

const rolesByCategory = {};
for (const stmt of roleAst.program.body) {
  if (stmt.type === 'VariableDeclaration') {
    for (const decl of stmt.declarations) {
      if (
        decl.id.type === 'Identifier' &&
        decl.id.name.endsWith('_ROLES') &&
        decl.init &&
        decl.init.type === 'ArrayExpression'
      ) {
        for (const el of decl.init.elements) {
          if (el && el.type === 'ObjectExpression') {
            const obj = {};
            for (const prop of el.properties) {
              if (prop.type === 'ObjectProperty' && prop.key.type === 'Identifier') {
                obj[prop.key.name] = roleSrc.slice(prop.value.start, prop.value.end).replace(/\s+/g, ' ').trim();
              }
            }
            const cat = (obj.category || '').replace(/['"]/g, '');
            if (!rolesByCategory[cat]) rolesByCategory[cat] = [];
            rolesByCategory[cat].push(obj);
          }
        }
      }
    }
  }
}

// 2. Parse lazyScreens map
const lazySrc = read('src/components/screens/lazyScreens.ts');
const lazyScreens = [];
const lazyRe = /export const (\w+)\s*=\s*lazyNamed[^(]*\(\(\)\s*=>\s*import\('([^']+)'\),\s*'([^']+)'\)/g;
let lm;
while ((lm = lazyRe.exec(lazySrc))) {
  const impPath = path.normalize(path.join('src/components/screens', lm[2])) + '.tsx';
  lazyScreens.push({ symbol: lm[1], file: impPath, exportName: lm[3] });
}

// 3. Scan src/ for modals, drawers, popovers, prints, exports, confirms
function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) && !/\.node\.test\./.test(e.name)) out.push(p);
  }
  return out;
}

const srcFiles = walk('src');
const overlaySummary = [];
for (const f of srcFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  const modalTags = [...new Set(txt.match(/<(?:Modal|KineticModalShell|[A-Z]\w*(?:Modal|Kiosk|Simulator))\b/g) || [])].map((s) => s.slice(1));
  const drawerTags = [...new Set(txt.match(/<(?:KineticSlideOverInspector|[A-Z]\w*(?:Drawer|Inspector))\b/g) || [])].map((s) => s.slice(1));
  const popoverTags = [...new Set(txt.match(/<(?:LivePopoverPanel|LiveDropdownMenu|ToastStack|NotificationDropdown|TaskDropdown|TopBarSearchDropdown|AtriumIntroOverlay|GuidePortalOverlay)\b/g) || [])].map((s) => s.slice(1));
  const hasPrint = /window\.print\(|isPrintModal\b/.test(txt);
  const hasExport = /downloadBlobFile\(|renderCardOrLabelPngBlob\(|URL\.createObjectURL\(|\.csv\b|exportDataBackup/.test(txt);
  const hasConfirm = /confirmDelete|deleteConfirm|hold|window\.confirm|showUndoToast|ConcurrencyConflictModal|TenantLifecycleModal|WorkspaceSwitchConfirmModal/.test(txt);

  if (modalTags.length || drawerTags.length || popoverTags.length || hasPrint || hasExport) {
    overlaySummary.push({ file: f, modalTags, drawerTags, popoverTags, hasPrint, hasExport, hasConfirm });
  }
}

// 4. ActiveScreen union
const typesSrc = read('src/types/index.ts');
const activeScreenMatch = typesSrc.match(/export type ActiveScreen =([\s\S]*?);/);
const activeScreens = activeScreenMatch
  ? [...activeScreenMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1])
  : [];

const outDir = path.join(ROOT, 'inventory/extracted');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, 'map-facts.json'),
  JSON.stringify({ activeScreens, rolesByCategory, lazyScreens, overlaySummary }, null, 2),
  'utf8'
);

console.log('ActiveScreen keys:', activeScreens.length);
console.log('Categories in roleCatalog:', Object.keys(rolesByCategory).length);
for (const [cat, roles] of Object.entries(rolesByCategory)) {
  console.log(`  ${cat}: ${roles.length} roles (${roles.map((r) => r.key.replace(/['"]/g, '')).join(', ')})`);
}
console.log('LazyScreen components:', lazyScreens.length);
console.log('Files with overlays/print/export:', overlaySummary.length);
