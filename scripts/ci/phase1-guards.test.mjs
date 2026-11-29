import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runPhase1Guards } from './phase1-guards-lib.mjs';

function createCleanFixtureWorkspace() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atrium-ci-guards-'));
  fs.mkdirSync(path.join(rootDir, 'src/config'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'src/utils/locales'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'src/components'), { recursive: true });

  fs.writeFileSync(
    path.join(rootDir, 'src/config/localStorageRegistry.ts'),
    `export const LOCAL_STORAGE_REGISTRY = [{ key: 'atrium_lang' }] as const;\n`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(rootDir, 'src/config/featureFlags.ts'),
    `export const PHASE2_5_TABLES = new Set(['scf_accounts']);\n`,
    'utf8'
  );
  const locales = JSON.stringify({ hello: 'Hello' }, null, 2);
  fs.writeFileSync(path.join(rootDir, 'src/utils/locales/en.json'), locales, 'utf8');
  fs.writeFileSync(path.join(rootDir, 'src/utils/locales/fr.json'), locales, 'utf8');
  fs.writeFileSync(path.join(rootDir, 'src/utils/locales/ar.json'), locales, 'utf8');

  const baselinePath = path.join(rootDir, 'baseline.json');
  fs.writeFileSync(
    baselinePath,
    JSON.stringify(
      {
        version: 2,
        metrics: {
          showToastOnly: 0,
          forbiddenLiterals: 0,
          unregisteredStorageKeys: 0,
          i18nAsymmetry: 0,
          quarantineLeaks: 0,
        },
        ratchets: {
          catchSwallowing: 0,
          unsafeAnyCasts: 0,
          wilayaAndOfficialCopy: 0,
          numericCreationDefaults: 0,
          hardcodedJsxAlertCopy: 0,
        },
      },
      null,
      2
    ),
    'utf8'
  );

  return { rootDir, baselinePath };
}

function withFixture(fn) {
  const ctx = createCleanFixtureWorkspace();
  try {
    fn(ctx);
  } finally {
    fs.rmSync(ctx.rootDir, { recursive: true, force: true });
  }
}

test('Baseline clean fixture passes strict and ratchet checks with zero violations', () => {
  withFixture(({ rootDir, baselinePath }) => {
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.totalStrictViolations, 0);
    assert.deepEqual(res.regressions, []);
  });
});

test('Probe 1: catches inline onClick showToast-only handler with zero side effects', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/BadInline.tsx'),
      `export function BadInline() {\n  return <button onClick={() => showToast({ type: 'info', title: 'Coming soon' })}>Go</button>;\n}\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.ok(res.strictMetrics.showToastOnly >= 1);
    assert.ok(res.findings.toastOnlyFindings.some((f) => f.includes('BadInline.tsx') && f.includes('[inline]')));
  });
});

test('Probe 2: catches named handle* showToast-only handler with zero side effects', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/BadNamed.tsx'),
      `export function BadNamed() {\n  const handleFakeAction = () => {\n    showToast({ type: 'info', title: 'Stub action' });\n  };\n  return <button onClick={handleFakeAction}>Run</button>;\n}\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.ok(res.strictMetrics.showToastOnly >= 1);
    assert.ok(res.findings.toastOnlyFindings.some((f) => f.includes('named:handleFakeAction')));
  });
});

test('Probe 3: rejects smuggled literals inside *Data.ts (no blanket *Data.ts bypass)', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.mkdirSync(path.join(rootDir, 'src/components/screens/fake'), { recursive: true });
    fs.writeFileSync(
      path.join(rootDir, 'src/components/screens/fake/fakeData.ts'),
      `export const FAKE_ACCOUNT = 'acc_01';\nexport const FAKE_STAFF = 'stf_01';\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.ok(res.strictMetrics.forbiddenLiterals >= 2);
    assert.ok(res.findings.literalFindings.some((f) => f.includes('fakeData.ts')));
  });
});

test('Probe 4: rejects hardcoded staff/tenant fallback IDs (staff_01, stf_pm_01)', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/ActorLeak.ts'),
      `export const a = 'staff_01';\nexport const b = 'stf_pm_01';\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.strictMetrics.forbiddenLiterals, 2);
  });
});

test('Probe 5: rejects synthetic sample NIF 001916001234567 and generic *.supabase.co URLs', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/HostAndNifLeak.ts'),
      `export const sampleNif = '001916001234567';\nexport const endpoint = 'https://evil-tenant.supabase.co';\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.strictMetrics.forbiddenLiterals, 2);
  });
});

test('Probe 6: rejects stale 58 wilayas string and blocking window.alert()', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/StaleAlert.tsx'),
      `export const label = '58 wilayas';\nexport function warn() { window.alert('blocked'); }\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.strictMetrics.forbiddenLiterals, 2);
  });
});

test('Probe 7: catches unregistered localStorage key usage', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/RogueStorage.ts'),
      `export function save() { localStorage.setItem('rogue_unregistered_key', '1'); }\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.strictMetrics.unregisteredStorageKeys, 1);
    assert.ok(res.findings.unregisteredStorageKeys[0].includes('rogue_unregistered_key'));
  });
});

test('Probe 8: catches EN/FR/AR i18n dictionary key asymmetry', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/utils/locales/en.json'),
      JSON.stringify({ hello: 'Hello', only_in_en: 'Missing elsewhere' }, null, 2),
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.strictMetrics.i18nAsymmetry, 2);
  });
});

test('Probe 9: catches Phase 2-5 production override quarantine leak', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/config/featureFlags.ts'),
      `export const PHASE2_5_TABLES = new Set(['scf_accounts']);\nexport const ALLOW_PROD_PHASE2_5 = true;\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.strictMetrics.quarantineLeaks, 1);
  });
});

test('Probe 10: triggers monotonic ratchet regression on catchSwallowing and unsafeAnyCasts', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/RatchetDebt.ts'),
      `export function messy(x: unknown) {\n  try { return (x as any).id; } catch {}\n}\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.ratchetMetrics.catchSwallowing, 1);
    assert.equal(res.ratchetMetrics.unsafeAnyCasts, 1);
    assert.ok(res.regressions.some((r) => r.startsWith('ratchet:catchSwallowing:')));
    assert.ok(res.regressions.some((r) => r.startsWith('ratchet:unsafeAnyCasts:')));
  });
});

test('Probe 11: triggers monotonic ratchet regression on numericCreationDefaults and wilayaAndOfficialCopy', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/FormAndWilaya.tsx'),
      `export function FormAndWilaya() {\n  const [price] = useState(15000);\n  return <span>Official Wilayas (69 Wilayas) {price}</span>;\n}\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.ratchetMetrics.numericCreationDefaults, 1);
    assert.equal(res.ratchetMetrics.wilayaAndOfficialCopy, 1);
    assert.ok(res.regressions.some((r) => r.startsWith('ratchet:numericCreationDefaults:')));
    assert.ok(res.regressions.some((r) => r.startsWith('ratchet:wilayaAndOfficialCopy:')));
  });
});

test('Probe 12: triggers monotonic ratchet regression on hardcodedJsxAlertCopy in .tsx', () => {
  withFixture(({ rootDir, baselinePath }) => {
    fs.writeFileSync(
      path.join(rootDir, 'src/components/HardcodedBanner.tsx'),
      `export function HardcodedBanner() {\n  return (\n    <span>Rates not verified</span>\n  );\n}\n`,
      'utf8'
    );
    const res = runPhase1Guards({ rootDir, baselinePath });
    assert.equal(res.ratchetMetrics.hardcodedJsxAlertCopy, 1);
    assert.ok(res.regressions.some((r) => r.startsWith('ratchet:hardcodedJsxAlertCopy:')));
  });
});
