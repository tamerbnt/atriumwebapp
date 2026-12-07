#!/usr/bin/env node
/**
 * Step 4 Automated AST Element & Translation Extractor for Atrium
 * Uses @babel/parser (TypeScript + JSX) to read-only extract all UI controls,
 * handlers, tables, option arrays, translation calls, missing locale keys, and hardcoded text.
 * Writes only inside inventory/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const babelParser = require('@babel/parser');

const ROOT = process.cwd();
const LOCALES_DIR = path.join(ROOT, 'src/utils/locales');
const LOCALES = {
  en: JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en.json'), 'utf8')),
  fr: JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'fr.json'), 'utf8')),
  ar: JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'ar.json'), 'utf8')),
};

const INTERACTIVE_TAGS = new Set([
  'button', 'a', 'input', 'select', 'textarea', 'form', 'option',
  'Button', 'AtriumButton', 'LiquidButton', 'LiveButton', 'LiveIconButton', 'IconButton',
  'Toggle', 'LiveSwitch', 'LabelInput', 'LabelSelect', 'LabelTextarea',
  'FilterSelect', 'LiveSelect', 'Select', 'LiveSegmentedControl', 'Segmented',
  'BeadTabs', 'BinderTabs', 'Seek', 'Menu',
  'LiveDropdownMenu', 'LivePopoverPanel',
  'SettingsAccordionRow', 'PWAInstallButton',
]);

const CONTAINER_AND_DATA_TAGS = new Set([
  'Modal', 'KineticModalShell', 'KineticSlideOverInspector',
  'KineticFilterModal', 'KineticFloatingBulkBar', 'KineticRow', 'KineticRowFan',
  'KineticCollectionStage', 'KineticDetailIsland',
  'ScreenHeaderBar', 'ScreenKpiBanner', 'ScreenCollectionToolbar', 'ScreenPod',
  'UniversalDataCollection', 'ListAdvancedMenuButton',
  'DashboardMetricCard', 'DashboardPod', 'DarkEspressoCard', 'GuardianCard',
  'MonthlyAreaChart', 'PillBarHistogram', 'DonutChart',
  'table', 'thead', 'th',
  'HomeShell', 'HomeHeroRow', 'HomeSetupPod', 'HomeAnchorCard', 'HomeKioskCard',
  'HomeOperationalRow', 'HomePreviewCard', 'HomeLiveHistoryPod', 'HomeKineticEventRow',
]);

const HANDLER_ATTRS = new Set([
  'onClick', 'onChange', 'onCheckedChange', 'onValueChange', 'onSelect',
  'onPress', 'onSubmit', 'onClose', 'onRequestClose', 'onToggle',
  'onAction', 'onKeyDown', 'onPointerUp', 'onClearFocus',
]);

const TEXT_ATTRS = new Set([
  'label', 'title', 'placeholder', 'aria-label', 'tooltip', 'summary',
  'helperText', 'emptyTitle', 'emptyDescription', 'searchPlaceholder',
  'confirmLabel', 'cancelLabel', 'primaryLabel', 'secondaryLabel',
]);

function jsxNameToString(nameNode) {
  if (!nameNode) return '';
  if (nameNode.type === 'JSXIdentifier') return nameNode.name;
  if (nameNode.type === 'JSXMemberExpression') {
    return `${jsxNameToString(nameNode.object)}.${jsxNameToString(nameNode.property)}`;
  }
  if (nameNode.type === 'JSXNamespacedName') {
    return `${nameNode.namespace.name}:${nameNode.name.name}`;
  }
  return '';
}

function sliceCode(src, node, maxLen = 140) {
  if (!node || typeof node.start !== 'number' || typeof node.end !== 'number') return '';
  const txt = src.slice(node.start, node.end).replace(/\s+/g, ' ').trim();
  return txt.length > maxLen ? txt.slice(0, maxLen - 3) + '...' : txt;
}

function walkAst(node, fn, parent = null) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.type === 'string') {
    fn(node, parent);
  }
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra' || key === 'comments' || key === 'tokens') continue;
    const val = node[key];
    if (Array.isArray(val)) {
      for (const item of val) {
        if (item && typeof item.type === 'string') walkAst(item, fn, node);
      }
    } else if (val && typeof val.type === 'string') {
      walkAst(val, fn, node);
    }
  }
}

function getJsxElementText(jsxElem, src) {
  if (!jsxElem || !jsxElem.children) return '';
  const parts = [];
  for (const ch of jsxElem.children) {
    if (ch.type === 'JSXText') {
      const cleaned = ch.value.replace(/\s+/g, ' ').trim();
      if (cleaned) parts.push(cleaned);
    } else if (ch.type === 'JSXExpressionContainer' && ch.expression && ch.expression.type !== 'JSXEmptyExpression') {
      parts.push('{' + sliceCode(src, ch.expression, 90) + '}');
    } else if (ch.type === 'JSXElement') {
      const inner = getJsxElementText(ch, src);
      if (inner) parts.push(inner);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 200);
}

function analyzeFile(relPath) {
  const absPath = path.resolve(ROOT, relPath);
  if (!fs.existsSync(absPath)) {
    return { file: relPath, error: 'File not found' };
  }
  const src = fs.readFileSync(absPath, 'utf8');
  let ast;
  try {
    ast = babelParser.parse(src, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx'],
    });
  } catch (err) {
    return { file: relPath, error: `Parse error: ${err.message}` };
  }

  const interactive = [];
  const containers = [];
  const handlers = [];
  const tableHeaders = [];
  const optionArrays = [];
  const hardcodedStrings = [];
  const tCalls = [];
  const missingKeys = [];

  walkAst(ast.program, (node, parent) => {
    // 1. Translation calls t('key', ...)
    if (node.type === 'CallExpression') {
      const calleeTxt = sliceCode(src, node.callee, 80);
      if (calleeTxt === 't' || calleeTxt.endsWith('.t')) {
        const arg0 = node.arguments[0];
        if (arg0 && arg0.type === 'StringLiteral') {
          const key = arg0.value;
          const line = node.loc?.start.line || 0;
          const inEn = Object.prototype.hasOwnProperty.call(LOCALES.en, key);
          const inFr = Object.prototype.hasOwnProperty.call(LOCALES.fr, key);
          const inAr = Object.prototype.hasOwnProperty.call(LOCALES.ar, key);
          tCalls.push({ key, line, inEn, inFr, inAr });
          if (!inEn || !inFr || !inAr) {
            missingKeys.push({
              key,
              line,
              missingIn: [!inEn && 'en', !inFr && 'fr', !inAr && 'ar'].filter(Boolean),
            });
          }
        }
      }
    }

    // 2. JSX elements
    if (node.type === 'JSXOpeningElement') {
      const tag = jsxNameToString(node.name);
      const line = node.loc?.start.line || 0;
      const props = {};
      const nodeHandlers = [];

      for (const attr of node.attributes || []) {
        if (attr.type !== 'JSXAttribute') continue;
        const attrName = jsxNameToString(attr.name);
        let attrVal = 'true';
        if (attr.value) {
          if (attr.value.type === 'StringLiteral') {
            attrVal = attr.value.value;
          } else if (attr.value.type === 'JSXExpressionContainer' && attr.value.expression) {
            attrVal = sliceCode(src, attr.value.expression, 180);
          }
        }
        props[attrName] = attrVal;

        if (HANDLER_ATTRS.has(attrName) || /^on[A-Z]/.test(attrName)) {
          nodeHandlers.push({
            attr: attrName,
            expr: attrVal,
            line: attr.loc?.start.line || line,
          });
        }

        if (TEXT_ATTRS.has(attrName) && attr.value) {
          if (attr.value.type === 'StringLiteral' && /[A-Za-zÀ-ÿ\u0600-\u06FF]/.test(attr.value.value)) {
            hardcodedStrings.push({
              kind: `attr:${attrName}`,
              text: attr.value.value,
              line: attr.loc?.start.line || line,
            });
          } else if (attr.value.type === 'JSXExpressionContainer' && attr.value.expression) {
            const rawExpr = sliceCode(src, attr.value.expression, 240);
            if ((rawExpr.includes('language ===') || rawExpr.includes('language !==')) && !rawExpr.includes('t(')) {
              hardcodedStrings.push({
                kind: `inline_i18n_attr:${attrName}`,
                text: rawExpr,
                line: attr.loc?.start.line || line,
              });
            }
          }
        }

        if (
          (attrName === 'options' || attrName === 'tabs' || attrName === 'columns' || attrName === 'items' || attrName === 'labels') &&
          attr.value &&
          attr.value.type === 'JSXExpressionContainer' &&
          attr.value.expression
        ) {
          optionArrays.push({
            prop: attrName,
            line: attr.loc?.start.line || line,
            expr: sliceCode(src, attr.value.expression, 240),
          });
        }
      }

      const textContent = parent && parent.type === 'JSXElement' ? getJsxElementText(parent, src) : '';

      for (const h of nodeHandlers) {
        handlers.push({ tag, line: h.line, attr: h.attr, expr: h.expr });
      }

      const isInteractiveTag = INTERACTIVE_TAGS.has(tag);
      const hasInteractiveRoleOrHandler =
        !isInteractiveTag &&
        (Boolean(props.onClick) ||
          props.role === 'button' ||
          props.role === 'tab' ||
          props.role === 'menuitem' ||
          props.role === 'menuitemradio' ||
          props.role === 'switch' ||
          props.role === 'checkbox');

      if (isInteractiveTag || hasInteractiveRoleOrHandler) {
        interactive.push({
          tag,
          line,
          role: props.role || undefined,
          type: props.type || undefined,
          label: props.label || props.title || props['aria-label'] || props.placeholder || textContent || '',
          handlers: nodeHandlers.map((h) => `${h.attr}=${h.expr}`),
          testId: props['data-testid'] || undefined,
          disabled: props.disabled || undefined,
        });
      }

      if (CONTAINER_AND_DATA_TAGS.has(tag)) {
        containers.push({
          tag,
          line,
          title: props.title || props.id || props.tabKey || textContent || '',
          handlers: nodeHandlers.map((h) => `${h.attr}=${h.expr}`),
        });
      }

      if (tag === 'th') {
        tableHeaders.push({ line, text: textContent || props.title || '' });
      }
    }

    // 3. Hardcoded JSX text nodes
    if (node.type === 'JSXText') {
      const txt = node.value.replace(/\s+/g, ' ').trim();
      if (txt && /[A-Za-zÀ-ÿ\u0600-\u06FF]{2,}/.test(txt)) {
        hardcodedStrings.push({
          kind: 'jsx_text',
          text: txt.slice(0, 140),
          line: node.loc?.start.line || 0,
        });
      }
    }
  });

  const uniqueTKeys = [...new Set(tCalls.map((c) => c.key))];

  return {
    file: relPath,
    lines: src.split('\n').length,
    counts: {
      interactive: interactive.length,
      containersAndData: containers.length,
      handlers: handlers.length,
      tableHeaders: tableHeaders.length,
      optionArrays: optionArrays.length,
      tCalls: tCalls.length,
      uniqueTKeys: uniqueTKeys.length,
      missingLocaleKeys: missingKeys.length,
      hardcodedStrings: hardcodedStrings.length,
    },
    interactive,
    containers,
    handlers,
    tableHeaders,
    optionArrays,
    uniqueTKeys,
    missingKeys,
    hardcodedStrings,
  };
}

// CLI
const args = process.argv.slice(2);
if (args[0] === '--reconcile') {
  const csvPath = args[1];
  const jsonPaths = args.slice(2);
  if (!csvPath || jsonPaths.length === 0) {
    console.error('Usage: --reconcile <elements.csv> <extracted1.json> ...');
    process.exit(1);
  }
  const csvText = fs.readFileSync(path.resolve(ROOT, csvPath), 'utf8');
  const csvLines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const rowsByFileLine = new Set();
  const rowsByFile = new Map();
  for (let i = 1; i < csvLines.length; i++) {
    const cols = [];
    let cur = '';
    let inQ = false;
    const line = csvLines[i];
    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      if (ch === '"') {
        if (inQ && line[j + 1] === '"') { cur += '"'; j++; }
        else inQ = !inQ;
      } else if (ch === ',' && !inQ) {
        cols.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur);
    const fileCol = cols[12] || '';
    const evidenceCol = cols[15] || '';
    const baseFile = fileCol.split(':')[0].trim();
    if (!rowsByFile.has(baseFile)) rowsByFile.set(baseFile, []);
    rowsByFile.get(baseFile).push(cols);
    const m = /([A-Za-z0-9_./-]+\.tsx?):(\d+)/g;
    let mm;
    while ((mm = m.exec(fileCol + ' ' + evidenceCol))) {
      rowsByFileLine.add(`${mm[1]}:${mm[2]}`);
      rowsByFileLine.add(`${path.basename(mm[1])}:${mm[2]}`);
    }
  }

  let totalInteractive = 0;
  let totalUnreconciled = 0;
  for (const jp of jsonPaths) {
    const data = JSON.parse(fs.readFileSync(path.resolve(ROOT, jp), 'utf8'));
    for (const f of data.files || []) {
      const fileRows = rowsByFile.get(f.file) || [];
      const missingLines = [];
      for (const item of f.interactive || []) {
        totalInteractive++;
        const k1 = `${f.file}:${item.line}`;
        const k2 = `${path.basename(f.file)}:${item.line}`;
        if (!rowsByFileLine.has(k1) && !rowsByFileLine.has(k2)) {
          missingLines.push(item);
          totalUnreconciled++;
        }
      }
      console.log(`${f.file} | extracted_interactive=${f.counts.interactive} | csv_rows=${fileRows.length} | unreconciled=${missingLines.length}`);
      for (const ml of missingLines.slice(0, 10)) {
        console.log(`  MISSING ${f.file}:${ml.line} <${ml.tag}> label=${JSON.stringify(ml.label).slice(0, 60)}`);
      }
    }
  }
  console.log(`TOTAL extracted_interactive=${totalInteractive}, unreconciled=${totalUnreconciled}`);
  process.exit(totalUnreconciled > 0 ? 2 : 0);
}

let outPath = null;
const inputFiles = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') {
    outPath = args[++i];
  } else {
    inputFiles.push(args[i]);
  }
}

if (inputFiles.length === 0) {
  console.error('Provide input .ts/.tsx file paths.');
  process.exit(1);
}

const results = inputFiles.map(analyzeFile);
const summary = results.reduce((acc, r) => {
  if (r.counts) {
    for (const [k, v] of Object.entries(r.counts)) {
      acc[k] = (acc[k] || 0) + v;
    }
  }
  return acc;
}, {});

const payload = {
  generatedAt: new Date().toISOString(),
  fileCount: results.length,
  summary,
  files: results,
};

if (outPath) {
  const absOut = path.resolve(ROOT, outPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  fs.writeFileSync(absOut, JSON.stringify(payload, null, 2), 'utf8');
}

for (const r of results) {
  if (r.error) {
    console.log(`ERR ${r.file}: ${r.error}`);
  } else {
    console.log(
      `${r.file} (${r.lines}L) -> interactive:${r.counts.interactive}, containers:${r.counts.containersAndData}, handlers:${r.counts.handlers}, th:${r.counts.tableHeaders}, optArrays:${r.counts.optionArrays}, tCalls:${r.counts.tCalls} (uniq:${r.counts.uniqueTKeys}, missingLocale:${r.counts.missingLocaleKeys}), hardcoded:${r.counts.hardcodedStrings}`
    );
  }
}
console.log('SUMMARY:', JSON.stringify(summary));
