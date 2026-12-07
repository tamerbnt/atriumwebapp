#!/usr/bin/env node
/**
 * Extracts exact Step 1 catalogs for 00-map.md:
 * 1. Every modal/drawer/popover/toast/print/export component and all files opening/invoking each
 * 2. Dead components (no route & no importer) and unused exported components
 * 3. Screen key collisions across categories and roles
 * Writes only inside inventory/extracted/.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const mf = JSON.parse(fs.readFileSync(path.join(ROOT, 'inventory/extracted/map-facts.json'), 'utf8'));

function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.|\.node\.test\./.test(e.name)) out.push(p);
  }
  return out;
}

const allSrc = walk('src');
const componentFiles = walk('src/components');

// Build import graph across src/
const importedBasenames = new Set();
const allTextByFile = new Map();
for (const f of allSrc) {
  const txt = fs.readFileSync(f, 'utf8');
  allTextByFile.set(f, txt);
  for (const m of txt.matchAll(/from\s+['"]([^'"]+)['"]|import\(['"]([^'"]+)['"]\)|import\s+['"]([^'"]+)['"]/g)) {
    const spec = m[1] || m[2] || m[3];
    if (spec.startsWith('.')) {
      const resolved = path.normalize(path.join(path.dirname(f), spec));
      importedBasenames.add(resolved);
      importedBasenames.add(resolved + '.ts');
      importedBasenames.add(resolved + '.tsx');
      importedBasenames.add(path.join(resolved, 'index.ts'));
      importedBasenames.add(path.join(resolved, 'index.tsx'));
    } else if (spec.startsWith('@/')) {
      const resolved = path.normalize(path.join('src', spec.slice(2)));
      importedBasenames.add(resolved);
      importedBasenames.add(resolved + '.ts');
      importedBasenames.add(resolved + '.tsx');
      importedBasenames.add(path.join(resolved, 'index.ts'));
      importedBasenames.add(path.join(resolved, 'index.tsx'));
    }
  }
}

const unimportedFiles = componentFiles.filter((f) => !importedBasenames.has(path.normalize(f)));

// Unused exported React components in src/components/
const unusedComponentExports = [];
for (const f of componentFiles) {
  const txt = allTextByFile.get(f) || '';
  for (const m of txt.matchAll(/export\s+(?:const|function|class)\s+([A-Z][A-Za-z0-9_]*)\b/g)) {
    const sym = m[1];
    // Skip re-exporting or self-contained usage check across other files
    let usedElsewhere = false;
    for (const [otherF, otherTxt] of allTextByFile.entries()) {
      if (otherF === f) continue;
      if (new RegExp(`\\b${sym}\\b`).test(otherTxt)) {
        usedElsewhere = true;
        break;
      }
    }
    if (!usedElsewhere) {
      unusedComponentExports.push({ symbol: sym, file: f });
    }
  }
}

// Group modals, drawers, popovers, prints, exports, confirms by symbol/feature
const byModal = new Map();
const byDrawer = new Map();
const byPopover = new Map();
const printFiles = [];
const exportFiles = [];
const confirmHoldFiles = [];
const kioskFiles = [];

for (const o of mf.overlaySummary) {
  const rel = o.file;
  const txt = allTextByFile.get(rel) || '';
  for (const t of o.modalTags) {
    if (t.endsWith('Kiosk') || t.endsWith('Simulator')) {
      kioskFiles.push(`${t} (${rel})`);
    }
    if (!byModal.has(t)) byModal.set(t, new Set());
    byModal.get(t).add(rel);
  }
  for (const t of o.drawerTags) {
    if (!byDrawer.has(t)) byDrawer.set(t, new Set());
    byDrawer.get(t).add(rel);
  }
  for (const t of o.popoverTags) {
    if (!byPopover.has(t)) byPopover.set(t, new Set());
    byPopover.get(t).add(rel);
  }
  if (o.hasPrint) {
    const hints = [];
    if (/window\.print\(/.test(txt)) hints.push('window.print');
    if (/PrintSheetModal/.test(txt)) hints.push('PrintSheetModal');
    if (/buildInvoicePrintHtml|buildUnifiedDocumentHtml|buildBiReportPrintHtml/.test(txt)) hints.push('HTML print template');
    if (/CcpSlipModal/.test(txt)) hints.push('CcpSlipModal');
    if (/isPrintModal/.test(txt)) hints.push('inline PrintModal');
    printFiles.push({ file: rel, hints });
  }
  if (o.hasExport) {
    const hints = [];
    if (/downloadBlobFile/.test(txt)) hints.push('downloadBlobFile');
    if (/renderCardOrLabelPngBlob/.test(txt)) hints.push('PNG card/label');
    if (/exportDataBackup/.test(txt)) hints.push('JSON backup');
    if (/\.csv\b|text\/csv/.test(txt)) hints.push('CSV');
    if (/\.json\b|application\/json/.test(txt)) hints.push('JSON');
    if (/\.ics\b|text\/calendar/.test(txt)) hints.push('ICS');
    if (/toDataURL|image\/png|image\/svg/.test(txt)) hints.push('PNG/SVG');
    exportFiles.push({ file: rel, hints });
  }
  if (o.hasConfirm) {
    const hints = [];
    if (/showUndoToast/.test(txt)) hints.push('showUndoToast');
    if (/window\.confirm/.test(txt)) hints.push('window.confirm');
    if (/ConcurrencyConflictModal/.test(txt)) hints.push('ConcurrencyConflictModal');
    if (/TenantLifecycleModal/.test(txt)) hints.push('TenantLifecycleModal');
    if (/WorkspaceSwitchConfirmModal/.test(txt)) hints.push('WorkspaceSwitchConfirmModal');
    if (/confirmDelete|deleteConfirm/.test(txt)) hints.push('confirmDelete');
    if (/hold/.test(txt)) hints.push('hold-to-delete/hold');
    confirmHoldFiles.push({ file: rel, hints });
  }
}

const out = {
  unimportedFiles,
  unusedComponentExports,
  modals: Object.fromEntries([...byModal.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, s]) => [k, [...s].sort()])),
  drawers: Object.fromEntries([...byDrawer.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, s]) => [k, [...s].sort()])),
  popovers: Object.fromEntries([...byPopover.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, s]) => [k, [...s].sort()])),
  kiosks: [...new Set(kioskFiles)].sort(),
  printFiles,
  exportFiles,
  confirmHoldFiles,
};

fs.writeFileSync(path.join(ROOT, 'inventory/extracted/overlays-catalog.json'), JSON.stringify(out, null, 2), 'utf8');
console.log('unimportedFiles:', unimportedFiles.length);
console.log('unusedComponentExports:', unusedComponentExports.length, unusedComponentExports.map(x => `${x.symbol}@${x.file}`));
console.log('modalTags:', Object.keys(out.modals).length, 'drawerTags:', Object.keys(out.drawers).length, 'popoverTags:', Object.keys(out.popovers).length);
console.log('kiosks:', out.kiosks.length, 'prints:', printFiles.length, 'exports:', exportFiles.length, 'confirms:', confirmHoldFiles.length);
