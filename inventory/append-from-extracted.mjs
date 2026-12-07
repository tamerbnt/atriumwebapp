#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const WORKSPACE = process.cwd();
const LOCALES = {
  en: JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'src/utils/locales/en.json'), 'utf8')),
  fr: JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'src/utils/locales/fr.json'), 'utf8')),
  ar: JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'src/utils/locales/ar.json'), 'utf8')),
};

function parseCsvLine(line) {
  const cols = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ',') {
      cols.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur);
  return cols;
}

function csvCell(v) {
  const s = String(v ?? '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function extractLabels(rawLabel) {
  const s = String(rawLabel || '').trim();
  // Match single t('key', ...)
  const tMatch = s.match(/t\(\s*['"]([a-zA-Z0-9_.-]+)['"]/);
  if (tMatch && !s.includes('L(')) {
    const key = tMatch[1];
    const en = LOCALES.en[key] ?? `[MISSING:${key}]`;
    const fr = LOCALES.fr[key] ?? `[MISSING:${key}]`;
    const ar = LOCALES.ar[key] ?? `[MISSING:${key}]`;
    return { labelKey: key, en, fr, ar };
  }
  // Match L('en', 'fr', 'ar')
  const lMatch = s.match(/L\(\s*(['"`])([\s\S]*?)\1\s*,\s*(['"`])([\s\S]*?)\3\s*,\s*(['"`])([\s\S]*?)\5/);
  if (lMatch) {
    return { labelKey: '', en: lMatch[2], fr: lMatch[4], ar: lMatch[6] };
  }
  // Match language === 'ar' ? ar : language === 'fr' ? fr : en
  const langTernary = s.match(
    /language\s*===\s*'ar'\s*\?\s*(['"`])([\s\S]*?)\1\s*:\s*language\s*===\s*'fr'\s*\?\s*(['"`])([\s\S]*?)\3\s*:\s*(['"`])([\s\S]*?)\5/
  );
  if (langTernary) {
    return { labelKey: '', en: langTernary[6], fr: langTernary[4], ar: langTernary[2] };
  }
  // Match isAr ? ar : isFr ? fr : en OR isAr ? ar : isEn ? en : fr
  const arEnFr = s.match(
    /isAr\s*\?\s*(['"`])([\s\S]*?)\1\s*:\s*isEn\s*\?\s*(['"`])([\s\S]*?)\3\s*:\s*(['"`])([\s\S]*?)\5/
  );
  if (arEnFr) {
    return { labelKey: '', en: arEnFr[4], fr: arEnFr[6], ar: arEnFr[2] };
  }
  const arFrEn = s.match(
    /isAr\s*\?\s*(['"`])([\s\S]*?)\1\s*:\s*isFr\s*\?\s*(['"`])([\s\S]*?)\3\s*:\s*(['"`])([\s\S]*?)\5/
  );
  if (arFrEn) {
    return { labelKey: '', en: arFrEn[6], fr: arFrEn[4], ar: arFrEn[2] };
  }
  // Fallback cleaned label
  const clean = s.slice(0, 140);
  return { labelKey: tMatch ? tMatch[1] : '', en: clean, fr: clean, ar: clean };
}

function getSourceWindow(fileCache, relPath, lineNum) {
  if (!fileCache.has(relPath)) {
    const abs = path.join(WORKSPACE, relPath);
    fileCache.set(relPath, fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8').split('\n') : []);
  }
  const lines = fileCache.get(relPath);
  const start = Math.max(0, lineNum - 2);
  const end = Math.min(lines.length, lineNum + 14);
  return lines.slice(start, end).join(' ').replace(/\s+/g, ' ');
}

function extractHandlerSnippet(srcSnippet, tag) {
  const m =
    srcSnippet.match(/on(Click|Change|Submit|CheckedChange|ValueChange)\s*=\s*\{([^}{]+(?:\{[^}{]*\}[^}{]*)*)\}/) ||
    srcSnippet.match(/onToggle\s*=\s*\{([^}]+)\}/);
  if (m) return `${m[0].slice(0, 90)}`;
  if (tag === 'option') return '<select> option';
  if (tag === 'SettingsAccordionRow') return 'toggle(id)';
  return '';
}

function classifyEffect(relPath, item, snippet, customRule) {
  if (customRule) {
    const res = customRule(item, snippet);
    if (res) return res;
  }
  const lower = (snippet + ' ' + (item.label || '')).toLowerCase();
  if (item.tag === 'SettingsAccordionRow') return { effect: 'UI state', marker: 'UI-ONLY' };
  if (item.tag === 'BeadTabs') return { effect: 'UI state', marker: 'UI-ONLY' };
  if (item.tag === 'option') return { effect: 'UI state', marker: 'UI-ONLY' };
  if (lower.includes('export') && (lower.includes('csv') || lower.includes('json') || lower.includes('download') || lower.includes('triggercsvdownload'))) {
    return { effect: 'Export', marker: 'LOCAL-ONLY' };
  }
  if (lower.includes('print') || lower.includes('window.print')) {
    return { effect: 'Print', marker: 'UI-ONLY' };
  }
  if (lower.includes('navigate') || lower.includes('setscreen') || lower.includes('openfastswitch') || lower.includes('openonboarding') || lower.includes('onopenvouchermodal')) {
    return { effect: 'Navigation', marker: 'UI-ONLY' };
  }
  if (lower.includes('simulatehttpstatus') || lower.includes('triggerwebhookdelivery') || lower.includes('retrywebhookdelivery')) {
    return { effect: 'Data change', marker: 'MOCK' };
  }
  if (lower.includes('save') || lower.includes('upsert') || lower.includes('update') || lower.includes('create') || lower.includes('delete') || lower.includes('revoke') || lower.includes('purge') || lower.includes('commit') || lower.includes('rollback') || lower.includes('toggle') && !lower.includes('togglemute') || lower.includes('apply') || lower.includes('enableowner2fa') || lower.includes('disableowner2fa') || lower.includes('capture') || lower.includes('withdraw') || lower.includes('process') || lower.includes('decide') || lower.includes('submit') || lower.includes('onsubmit') || lower.includes('reset')) {
    return { effect: 'Data change', marker: 'REAL' };
  }
  if (lower.includes('setlanguage') || lower.includes('toggledark') || lower.includes('settheme') || lower.includes('setpalette') || lower.includes('setdensity') || lower.includes('autohide') || lower.includes('focusmode') || lower.includes('motion') || lower.includes('mute') || lower.includes('volume') || lower.includes('saveautoid')) {
    return { effect: 'Data change', marker: 'LOCAL-ONLY' };
  }
  if (item.tag === 'input' || item.tag === 'select' || item.tag === 'textarea' || item.tag === 'LabelInput' || item.tag === 'LabelSelect') {
    return { effect: 'UI state', marker: 'UI-ONLY' };
  }
  return { effect: 'UI state', marker: 'UI-ONLY' };
}

// Config batch mode via CLI JSON file argument
const configPath = process.argv[2];
if (!configPath) {
  console.error('Usage: node inventory/append-from-extracted.mjs <config.json>');
  process.exit(1);
}
const config = JSON.parse(fs.readFileSync(path.resolve(WORKSPACE, configPath), 'utf8'));
const csvPath = path.resolve(WORKSPACE, config.csvPath || 'inventory/elements.csv');
const rawCsv = fs.readFileSync(csvPath, 'utf8').trimEnd();
const existingLines = rawCsv.split('\n');
const existingEvidence = new Set();
const existingIds = new Set();
for (let i = 1; i < existingLines.length; i++) {
  const cols = parseCsvLine(existingLines[i]);
  if (cols.length !== 21) {
    throw new Error(`Existing CSV line ${i + 1} has ${cols.length} cols, expected 21`);
  }
  existingIds.add(cols[0]);
  existingEvidence.add(cols[15]);
}

const fileCache = new Map();
const appended = [];

// Track counter per prefix
const counters = {};

for (const batch of config.batches) {
  const extracted = JSON.parse(fs.readFileSync(path.resolve(WORKSPACE, batch.jsonPath), 'utf8'));
  for (const fileEntry of extracted.files) {
    const fileMeta = batch.files[fileEntry.file] || batch.defaultFileMeta;
    if (!fileMeta) {
      throw new Error(`No metadata configured for ${fileEntry.file}`);
    }
    const prefix = fileMeta.prefix;
    counters[prefix] = counters[prefix] || (fileMeta.startAt || 1);

    for (const item of fileEntry.interactive) {
      const ev = `${fileEntry.file}:${item.line}`;
      if (existingEvidence.has(ev)) continue;

      let id;
      do {
        id = `${prefix}-${String(counters[prefix]++).padStart(3, '0')}`;
      } while (existingIds.has(id));
      existingIds.add(id);
      existingEvidence.add(ev);

      const snippet = getSourceWindow(fileCache, fileEntry.file, item.line);
      const labels = extractLabels(item.label);
      const handler = item.handler || extractHandlerSnippet(snippet, item.tag);
      const { effect, marker } = classifyEffect(fileEntry.file, item, snippet);

      const row = [
        id,
        fileMeta.category,
        fileMeta.role,
        fileMeta.screen,
        fileMeta.region || item.region || 'workspace',
        item.type ? `${item.tag}:${item.type}` : item.tag,
        labels.labelKey,
        labels.en,
        labels.fr,
        labels.ar,
        '',
        handler,
        fileEntry.file,
        effect,
        marker,
        ev,
        '',
        '',
        '',
        '',
        '',
      ];
      appended.push(row.map(csvCell).join(','));
    }
  }
}

if (appended.length > 0) {
  fs.writeFileSync(csvPath, rawCsv + '\n' + appended.join('\n') + '\n', 'utf8');
}
console.log(`Appended ${appended.length} rows to ${path.relative(WORKSPACE, csvPath)}`);
