import fs from 'node:fs';
import path from 'node:path';

export function walkFiles(dir, matcher) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '__tests__' || entry.name === 'dist') continue;
      out.push(...walkFiles(full, matcher));
    } else if (matcher(full)) {
      out.push(full);
    }
  }
  return out;
}

const SIDE_EFFECT_REGEX =
  /(Service\.|syncCoordinator\.|window\.print|download[A-Z]|navigator\.clipboard|set[A-Z][a-zA-Z0-9_]*\(|add[A-Z]|update[A-Z]|delete[A-Z]|handle[A-Z]|registerUndoEntry|create[A-Z]|approve|reject|settle|disburse|export|URL\.createObjectURL|atriumActions\.|dispatch|mutate|on[A-Z][a-zA-Z0-9_]*\(|record[A-Z]|save[A-Z]|submit[A-Z]|post[A-Z]|apply[A-Z]|issue[A-Z]|trigger[A-Z]|reset[A-Z]|send[A-Z]|cancel[A-Z]|close[A-Z]|open[A-Z]|confirm[A-Z]|verify[A-Z]|fetch[A-Z]|sync[A-Z]|log[A-Z]|remove[A-Z]|toggle[A-Z]|generate[A-Z]|calculate[A-Z]|freeze[A-Z]|vacation[A-Z]|terminate[A-Z]|complete[A-Z]|assign[A-Z]|transfer[A-Z]|enroll[A-Z]|checkIn|checkOut|punch|readFile|FileReader|readAs|upsert[A-Z]|commit[A-Z]|stop[A-Z]|start[A-Z]|notify\(|globalState\s*=|\bthrow\s+)/;

function extractBraceBlock(text, openBraceIndex, maxLen = 12000) {
  let depth = 0;
  const limit = Math.min(text.length, openBraceIndex + maxLen);
  for (let i = openBraceIndex; i < limit; i++) {
    const ch = text[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return text.slice(openBraceIndex, i + 1);
      }
    }
  }
  return text.slice(openBraceIndex, limit);
}

export function runPhase1Guards({
  rootDir = process.cwd(),
  baselinePath = path.resolve(rootDir, 'scripts/ci/phase1-guards-baseline.json'),
} = {}) {
  const srcRoot = path.join(rootDir, 'src');
  const rel = (p) => path.relative(rootDir, p).replace(/\\/g, '/');
  const tsxFiles = walkFiles(
    srcRoot,
    (p) => /\.(ts|tsx)$/.test(p) && !p.endsWith('.test.ts') && !p.endsWith('.test.tsx')
  );

  // -------------------------------------------------------------------------
  // Guard 1: showToast-only handlers (inline & named)
  // -------------------------------------------------------------------------
  const toastOnlyFindings = [];
  for (const file of tsxFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');
    const seenLines = new Set();

    // 1a. Inline onClick arrow handlers
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!/onClick\s*:|onClick\s*=/.test(line)) continue;
      const windowText = lines.slice(i, Math.min(lines.length, i + 10)).join('\n');
      const arrowMatch = windowText.match(
        /onClick\s*[:=]\s*\{?\s*\([^)]*\)\s*=>\s*(\{[^}]{0,320}\}|showToast\??\([^;]{0,260}\))/
      );
      if (!arrowMatch) continue;
      const body = arrowMatch[1];
      if (!body.includes('showToast')) continue;
      if (!SIDE_EFFECT_REGEX.test(body)) {
        seenLines.add(i + 1);
        toastOnlyFindings.push(`${rel(file)}:${i + 1} [inline]`);
      }
    }

    // 1b. Named arrow / function handlers whose entire body only calls showToast
    const namedDeclRegex =
      /(?:const|let)\s+([a-zA-Z0-9_]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::\s*[^=>{]+)?=>\s*|function\s+([a-zA-Z0-9_]+)\s*\([^)]*\)\s*(?::\s*[^{]+)?\{/g;
    for (const m of content.matchAll(namedDeclRegex)) {
      const fnName = m[1] || m[2] || 'anonymous';
      if (/toast/i.test(fnName)) continue;
      const matchEnd = m.index + m[0].length;
      const after = content.slice(matchEnd, matchEnd + 400);
      let body = '';
      if (m[0].trimEnd().endsWith('{')) {
        body = extractBraceBlock(content, matchEnd - 1, 12000);
      } else if (after.startsWith('{')) {
        body = extractBraceBlock(content, matchEnd, 12000);
      } else {
        body = after.split('\n')[0] || '';
      }
      if (!body.includes('showToast(')) continue;
      if (SIDE_EFFECT_REGEX.test(body)) continue;
      const isHandlerName = /^(?:handle|on)[A-Z_]/.test(fnName);
      const returnsValue = /\breturn\s+(?!;|\}|void\b|undefined\b)[^\n;]+/.test(body);
      if (!isHandlerName && !rel(file).endsWith('.tsx') && returnsValue) continue;
      const lineNo = content.slice(0, m.index).split('\n').length;
      if (!seenLines.has(lineNo)) {
        toastOnlyFindings.push(`${rel(file)}:${lineNo} [named:${fnName}]`);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Guard 2: Forbidden hardcoded literals (no blanket *Data.ts exemption)
  // -------------------------------------------------------------------------
  const FIXTURE_ALLOWLIST = new Set([
    'src/services/seedData.ts',
    'src/utils/algerianWilayas.ts',
    'src/config/localStorageRegistry.ts',
  ]);
  const FORBIDDEN_PATTERNS = [
    { name: 'acc_01 fallback/literal', regex: /['"`]acc_01['"`]/g },
    { name: 'staff_01 fallback/literal', regex: /['"`]staff_01['"`]/g },
    { name: 'stf_01 fallback/literal', regex: /['"`]stf_01['"`]/g },
    { name: 'hardcoded supabase.co host', regex: /https?:\/\/[a-z0-9-]+\.supabase\.co/gi },
    { name: 'staging supabase host literal', regex: /tzzncsbvezywtaknwind\.supabase\.co/g },
    { name: 'unsplash demo avatar/artwork url', regex: /images\.unsplash\.com\/photo-/g },
    { name: 'demo NIF fiscal identifier', regex: /001916010044589/g },
    { name: 'sample NIF identifier', regex: /001916001234567/g },
    { name: 'demo RC registration identifier', regex: /16\/00-0988421/g },
    { name: 'demo Carte Fellah identifier', regex: /CAW-16-09418/g },
    { name: 'hardcoded PM staff fallback id', regex: /['"`]stf_pm_01['"`]/g },
    { name: 'hardcoded PM lead fallback id', regex: /['"`]crea_lead_01['"`]/g },
    { name: 'hardcoded salon member fallback id', regex: /['"`]mem_salon_/g },
    { name: 'hardcoded salon staff fallback id', regex: /['"`]stf_salon_01['"`]/g },
    { name: 'hardcoded MAT-GYM prefix', regex: /['"`]MAT-GYM-/g },
    { name: 'stale 58 wilayas reference', regex: /\b58\s*[Ww]ilayas?\b/g },
    { name: 'blocking browser alert/confirm/prompt', regex: /\bwindow\.(?:alert|confirm|prompt)\s*\(/g },
  ];

  const literalFindings = [];
  for (const file of tsxFiles) {
    const r = rel(file);
    if (FIXTURE_ALLOWLIST.has(r)) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    for (const { name, regex } of FORBIDDEN_PATTERNS) {
      lines.forEach((ln, idx) => {
        regex.lastIndex = 0;
        if (regex.test(ln)) {
          literalFindings.push(`${r}:${idx + 1} [${name}]`);
        }
      });
    }
  }

  // -------------------------------------------------------------------------
  // Guard 3: localStorage key registry parity
  // -------------------------------------------------------------------------
  const registryPath = path.join(srcRoot, 'config/localStorageRegistry.ts');
  const registryText = fs.existsSync(registryPath) ? fs.readFileSync(registryPath, 'utf8') : '';
  const registeredKeys = new Set();
  for (const m of registryText.matchAll(/key:\s*['"`]([^'"`]+)['"`]/g)) {
    registeredKeys.add(m[1]);
  }
  const unregisteredStorageKeys = [];
  for (const file of tsxFiles) {
    const r = rel(file);
    if (r === 'src/config/localStorageRegistry.ts') continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const m of content.matchAll(/localStorage\.(?:get|set|remove)Item\(\s*['"`]([^'"`]+)['"`]/g)) {
      const key = m[1];
      if (!registeredKeys.has(key)) {
        unregisteredStorageKeys.push(`${r} -> "${key}"`);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Guard 4: i18n dictionary key parity (EN / FR / AR)
  // -------------------------------------------------------------------------
  function loadLocaleKeys(lang) {
    const p = path.join(srcRoot, 'utils/locales', `${lang}.json`);
    if (!fs.existsSync(p)) return new Set();
    return new Set(Object.keys(JSON.parse(fs.readFileSync(p, 'utf8'))));
  }
  const enKeys = loadLocaleKeys('en');
  const frKeys = loadLocaleKeys('fr');
  const arKeys = loadLocaleKeys('ar');
  const i18nAsymmetry = [];
  for (const k of enKeys) {
    if (!frKeys.has(k)) i18nAsymmetry.push(`missing in fr.json: ${k}`);
    if (!arKeys.has(k)) i18nAsymmetry.push(`missing in ar.json: ${k}`);
  }
  for (const k of frKeys) {
    if (!enKeys.has(k)) i18nAsymmetry.push(`extra in fr.json: ${k}`);
  }
  for (const k of arKeys) {
    if (!enKeys.has(k)) i18nAsymmetry.push(`extra in ar.json: ${k}`);
  }

  // -------------------------------------------------------------------------
  // Guard 5: Phase 2-5 quarantine boundary & production override block
  // -------------------------------------------------------------------------
  const quarantineLeaks = [];
  const featureFlagsPath = path.join(srcRoot, 'config/featureFlags.ts');
  if (fs.existsSync(featureFlagsPath)) {
    const ffText = fs.readFileSync(featureFlagsPath, 'utf8');
    if (/ALLOW_PROD_PHASE2_5|allowProdOverride/.test(ffText)) {
      quarantineLeaks.push('src/config/featureFlags.ts exposes forbidden production override symbol');
    }
    if (!/PHASE2_5_TABLES/.test(ffText)) {
      quarantineLeaks.push('src/config/featureFlags.ts missing PHASE2_5_TABLES quarantine set');
    }
  }

  // -------------------------------------------------------------------------
  // Guard 6: Monotonic Ratchet Metrics (Stage 2 debt & hygiene boundaries)
  // -------------------------------------------------------------------------
  const catchSwallowingFindings = [];
  const unsafeAnyFindings = [];
  const wilayaOfficialCopyFindings = [];
  const numericCreationDefaultFindings = [];
  const hardcodedJsxAlertFindings = [];

  for (const file of tsxFiles) {
    const r = rel(file);
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');
    const isFixture = FIXTURE_ALLOWLIST.has(r);

    lines.forEach((ln, idx) => {
      if (/catch\s*(?:\([^)]*\))?\s*\{\s*\}/.test(ln)) {
        catchSwallowingFindings.push(`${r}:${idx + 1}`);
      }
      if (/\bas\s+any\b|\bas\s+unknown\s+as\b/.test(ln)) {
        unsafeAnyFindings.push(`${r}:${idx + 1}`);
      }
      if (!isFixture && /\b69\s*[Ww]ilayas?\b|\b58\s*WILAYAS?\b|Official\s+Wilayas/.test(ln)) {
        wilayaOfficialCopyFindings.push(`${r}:${idx + 1}`);
      }
      if (
        !isFixture &&
        /useState(?:<[^>]+>)?\(\s*['"]?(?:15000|50000|4500|14250000|15000000|6500|2800|1500|500|150000|2\.5)['"]?\s*\)/.test(ln)
      ) {
        numericCreationDefaultFindings.push(`${r}:${idx + 1}`);
      }
      if (
        r.endsWith('.tsx') &&
        />\s*(?:Rates not verified|Manual calculation required|Official document|Issue Official)\b/.test(ln)
      ) {
        hardcodedJsxAlertFindings.push(`${r}:${idx + 1}`);
      }
    });
  }

  for (const lang of ['en', 'fr', 'ar']) {
    const lp = path.join(srcRoot, 'utils/locales', `${lang}.json`);
    if (!fs.existsSync(lp)) continue;
    const raw = fs.readFileSync(lp, 'utf8');
    raw.split('\n').forEach((ln, idx) => {
      if (/\b69\s*[Ww]ilayas?\b|\b58\s*WILAYAS?\b|Official Wilayas|Référentiel officiel des Wilayas|الدليل الرسمي للولايات/.test(ln)) {
        wilayaOfficialCopyFindings.push(`${rel(lp)}:${idx + 1}`);
      }
    });
  }

  const strictMetrics = {
    showToastOnly: toastOnlyFindings.length,
    forbiddenLiterals: literalFindings.length,
    unregisteredStorageKeys: unregisteredStorageKeys.length,
    i18nAsymmetry: i18nAsymmetry.length,
    quarantineLeaks: quarantineLeaks.length,
  };

  const ratchetMetrics = {
    catchSwallowing: catchSwallowingFindings.length,
    unsafeAnyCasts: unsafeAnyFindings.length,
    wilayaAndOfficialCopy: wilayaOfficialCopyFindings.length,
    numericCreationDefaults: numericCreationDefaultFindings.length,
    hardcodedJsxAlertCopy: hardcodedJsxAlertFindings.length,
  };

  const totalStrictViolations = Object.values(strictMetrics).reduce((s, v) => s + v, 0);

  const baselineRaw = fs.existsSync(baselinePath)
    ? JSON.parse(fs.readFileSync(baselinePath, 'utf8'))
    : {};
  const baselineStrict = baselineRaw.metrics || {};
  const baselineRatchets = baselineRaw.ratchets || {};

  const regressions = [];
  for (const [metric, count] of Object.entries(strictMetrics)) {
    const allowed = typeof baselineStrict[metric] === 'number' ? baselineStrict[metric] : Infinity;
    if (count > allowed) regressions.push(`${metric}: ${count} > baseline ${allowed}`);
  }
  for (const [metric, count] of Object.entries(ratchetMetrics)) {
    const allowed = typeof baselineRatchets[metric] === 'number' ? baselineRatchets[metric] : Infinity;
    if (count > allowed) regressions.push(`ratchet:${metric}: ${count} > baseline ${allowed}`);
  }

  return {
    strictMetrics,
    ratchetMetrics,
    totalStrictViolations,
    baselineStrict,
    baselineRatchets,
    regressions,
    findings: {
      toastOnlyFindings,
      literalFindings,
      unregisteredStorageKeys,
      i18nAsymmetry,
      quarantineLeaks,
      catchSwallowingFindings,
      unsafeAnyFindings,
      wilayaOfficialCopyFindings,
      numericCreationDefaultFindings,
      hardcodedJsxAlertFindings,
    },
  };
}
