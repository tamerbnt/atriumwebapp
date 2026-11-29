#!/usr/bin/env node
/**
 * Phase 1 CI Guards (Section 12.5)
 * Default (Step 8 Strict): Fails (exit 1) if totalStrictViolations > 0 OR any monotonic ratchet regresses.
 * Ratchet (--ratchet legacy mode): Fails (exit 1) if ANY metric or ratchet regresses above baseline.
 */
import { runPhase1Guards } from './phase1-guards-lib.mjs';

const STRICT = !process.argv.includes('--ratchet');
const result = runPhase1Guards();
const {
  strictMetrics,
  ratchetMetrics,
  totalStrictViolations,
  baselineStrict,
  baselineRatchets,
  regressions,
  findings,
} = result;

console.log(`=== Atrium Phase 1 CI Guards (${STRICT ? 'STRICT + RATCHET' : 'RATCHET'}) ===`);
console.log(`1. showToast-only handlers (inline & named): ${strictMetrics.showToastOnly} (baseline: ${baselineStrict.showToastOnly ?? 'n/a'})`);
findings.toastOnlyFindings.slice(0, 30).forEach((f) => console.log(`   - ${f}`));
if (findings.toastOnlyFindings.length > 30) console.log(`   ... +${findings.toastOnlyFindings.length - 30} more`);

console.log(`2. Forbidden literals (no *Data.ts bypass): ${strictMetrics.forbiddenLiterals} (baseline: ${baselineStrict.forbiddenLiterals ?? 'n/a'})`);
findings.literalFindings.slice(0, 30).forEach((f) => console.log(`   - ${f}`));
if (findings.literalFindings.length > 30) console.log(`   ... +${findings.literalFindings.length - 30} more`);

console.log(`3. Unregistered localStorage keys: ${strictMetrics.unregisteredStorageKeys} (baseline: ${baselineStrict.unregisteredStorageKeys ?? 'n/a'})`);
findings.unregisteredStorageKeys.forEach((f) => console.log(`   - ${f}`));

console.log(`4. EN/FR/AR i18n dictionary asymmetry: ${strictMetrics.i18nAsymmetry} (baseline: ${baselineStrict.i18nAsymmetry ?? 'n/a'})`);
findings.i18nAsymmetry.slice(0, 20).forEach((f) => console.log(`   - ${f}`));

console.log(`5. Phase 2-5 quarantine boundary leaks: ${strictMetrics.quarantineLeaks} (baseline: ${baselineStrict.quarantineLeaks ?? 'n/a'})`);
findings.quarantineLeaks.forEach((f) => console.log(`   - ${f}`));

console.log('--- Monotonic Guard Ratchets (Stage 2 Ceiling) ---');
console.log(`   - catchSwallowing:         ${ratchetMetrics.catchSwallowing} / max ${baselineRatchets.catchSwallowing ?? 'n/a'}`);
console.log(`   - unsafeAnyCasts:          ${ratchetMetrics.unsafeAnyCasts} / max ${baselineRatchets.unsafeAnyCasts ?? 'n/a'}`);
console.log(`   - wilayaAndOfficialCopy:   ${ratchetMetrics.wilayaAndOfficialCopy} / max ${baselineRatchets.wilayaAndOfficialCopy ?? 'n/a'}`);
console.log(`   - numericCreationDefaults: ${ratchetMetrics.numericCreationDefaults} / max ${baselineRatchets.numericCreationDefaults ?? 'n/a'}`);
console.log(`   - hardcodedJsxAlertCopy:   ${ratchetMetrics.hardcodedJsxAlertCopy} / max ${baselineRatchets.hardcodedJsxAlertCopy ?? 'n/a'}`);

if (STRICT && totalStrictViolations > 0) {
  console.error(`\nFAILED: ${totalStrictViolations} Phase 1 strict guard violation(s) remain.`);
  process.exit(1);
}
if (regressions.length > 0) {
  console.error(`\nFAILED (RATCHET REGRESSION): ${regressions.join('; ')}`);
  process.exit(1);
}
console.log(`\nSummary: ${totalStrictViolations} strict finding(s), 0 ratchet regressions [${STRICT ? 'STRICT PASS' : 'RATCHET PASS'}].`);
