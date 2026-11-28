#!/usr/bin/env node
/**
 * Atrium Phase 5 CI Gate: Schema-Drift & Table Coverage Check (Section 9)
 *
 * Verifies:
 *   1. Every table referenced in TypeScript code (`.from()`, `fetchTable()`,
 *      `fetchTenantTableRows()`, `mutateOrQueueUpsert()`, `softDeleteRow()`,
 *      `CATEGORY_TABLE_MAP`, and non-legacy `TABLE_REPLAY_PRIORITY`) exists in SQL
 *      schemas/migrations (`CREATE TABLE` or `ALTER TABLE ... RENAME TO`).
 *   2. Every `CATEGORY_TABLE_MAP` entry has either direct service/store query usage
 *      or explicit documentation in `src/lib/supabase/schemaRegistry.ts`.
 *   3. Every entry in `DOCUMENTED_RESERVED_TABLES` and `LEGACY_QUEUE_TABLE_ALIASES`
 *      stays in sync with SQL schemas and `offlineQueue.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', '.git', '.tmp_verify'].includes(entry.name)) continue;
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function collectSqlTables() {
  const sqlFiles = [
    path.join(ROOT, 'supabase_schema.sql'),
    path.join(ROOT, 'supabase_project_milestone.sql'),
    path.join(ROOT, 'supabase_trading_commercial.sql'),
    path.join(ROOT, 'supabase_traceability_migration.sql'),
    ...walkFiles(path.join(ROOT, 'supabase', 'migrations'), ['.sql']).sort(),
  ].filter((f) => fs.existsSync(f));

  const tables = new Set();
  for (const file of sqlFiles) {
    const sql = fs.readFileSync(file, 'utf8');
    for (const m of sql.matchAll(
      /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?([a-zA-Z0-9_]+)/gi
    )) {
      tables.add(m[1]);
    }
    for (const m of sql.matchAll(
      /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:public\.)?[a-zA-Z0-9_]+\s+RENAME\s+TO\s+([a-zA-Z0-9_]+)/gi
    )) {
      tables.add(m[1]);
    }
  }
  return tables;
}

function extractObjectKeys(source, constRegex) {
  const block = source.match(constRegex)?.[0] || '';
  const keys = new Set();
  for (const m of block.matchAll(/^\s*([a-zA-Z0-9_]+)\s*:/gm)) {
    keys.add(m[1]);
  }
  return keys;
}

function main() {
  const sqlTables = collectSqlTables();
  const srcFiles = walkFiles(path.join(ROOT, 'src'), ['.ts', '.tsx']).filter(
    (f) => !f.includes('__tests__') && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx')
  );

  // 1. Collect all table queries referenced directly in non-test code
  const queriedTables = new Set();
  const queryPatterns = [
    /\.from\(\s*['"]([a-zA-Z0-9_]+)['"]\s*\)/g,
    /\bfetchTable\(\s*['"]([a-zA-Z0-9_]+)['"]/g,
    /\bfetchTenantTableRows\(\s*['"]([a-zA-Z0-9_]+)['"]/g,
    /\bmutateOrQueueUpsert\(\s*['"]([a-zA-Z0-9_]+)['"]/g,
    /\bsoftDeleteRow\(\s*['"]([a-zA-Z0-9_]+)['"]/g,
    /\brestoreRow\(\s*['"]([a-zA-Z0-9_]+)['"]/g,
  ];

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of queryPatterns) {
      for (const m of content.matchAll(pattern)) {
        queriedTables.add(m[1]);
      }
    }
  }

  // 2. Collect CATEGORY_TABLE_MAP tables
  const syncSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'lib', 'supabase', 'syncCoordinator.ts'),
    'utf8'
  );
  const catBlock = syncSrc.match(/export const CATEGORY_TABLE_MAP[\s\S]*?\n\};/)?.[0] || '';
  const categoryTables = new Set(
    [...catBlock.matchAll(/['"]([a-zA-Z0-9_]+)['"]/g)].map((m) => m[1])
  );

  // 3. Collect TABLE_REPLAY_PRIORITY tables
  const queueSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'lib', 'supabase', 'offlineQueue.ts'),
    'utf8'
  );
  const replayTables = extractObjectKeys(
    queueSrc,
    /const TABLE_REPLAY_PRIORITY[\s\S]*?\n\};/
  );

  // 4. Collect Schema Registry definitions (reserved tables & legacy queue aliases)
  const registrySrc = fs.readFileSync(
    path.join(ROOT, 'src', 'lib', 'supabase', 'schemaRegistry.ts'),
    'utf8'
  );
  const legacyAliases = extractObjectKeys(
    registrySrc,
    /export const LEGACY_QUEUE_TABLE_ALIASES[\s\S]*?\n\};/
  );
  const reservedTables = new Set(
    [...registrySrc.matchAll(/\{\s*table:\s*['"]([a-zA-Z0-9_]+)['"]/g)].map((m) => m[1])
  );

  // Collect tables directly handled by service modules (excluding realtimeService)
  const servicesFiles = walkFiles(path.join(ROOT, 'src', 'lib', 'supabase', 'services'), [
    '.ts',
  ]).filter((f) => !f.endsWith('realtimeService.ts'));
  const servicesCorpus = servicesFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

  const errors = [];

  for (const tbl of queriedTables) {
    if (!sqlTables.has(tbl)) {
      errors.push(`Code query references table "${tbl}" which does not exist in SQL schemas/migrations.`);
    }
  }

  for (const tbl of categoryTables) {
    if (!sqlTables.has(tbl)) {
      errors.push(`CATEGORY_TABLE_MAP table "${tbl}" missing from SQL schemas/migrations.`);
    }
    const hasServiceRef =
      servicesCorpus.includes(`'${tbl}'`) || servicesCorpus.includes(`"${tbl}"`);
    if (!hasServiceRef && !reservedTables.has(tbl)) {
      errors.push(
        `CATEGORY_TABLE_MAP table "${tbl}" has neither service query usage nor documented reservation in schemaRegistry.ts.`
      );
    }
  }

  for (const tbl of replayTables) {
    if (legacyAliases.has(tbl)) continue;
    if (!sqlTables.has(tbl)) {
      errors.push(`TABLE_REPLAY_PRIORITY table "${tbl}" missing from SQL schemas/migrations.`);
    }
  }

  for (const tbl of reservedTables) {
    if (!sqlTables.has(tbl)) {
      errors.push(`DOCUMENTED_RESERVED_TABLES entry "${tbl}" missing from SQL schemas/migrations.`);
    }
  }

  // Explicitly ensure Phase 3 active feature tables have UI + service wiring
  const requiredActiveTables = [
    'btp_safety_incidents',
    'agri_cold_storage',
    'agri_stock_items',
    'legal_invoices',
  ];
  for (const tbl of requiredActiveTables) {
    if (!sqlTables.has(tbl) || !queriedTables.has(tbl)) {
      errors.push(`Expected active table "${tbl}" is missing SQL or service wiring.`);
    }
  }

  console.log('=== Atrium Phase 5 Schema-Drift Check ===');
  console.log(`SQL tables discovered: ${sqlTables.size}`);
  console.log(`Queried code tables:   ${queriedTables.size}`);
  console.log(`CATEGORY_TABLE_MAP:    ${categoryTables.size}`);
  console.log(`TABLE_REPLAY_PRIORITY: ${replayTables.size} (legacy aliases: ${legacyAliases.size})`);
  console.log(`Reserved isolated:     ${reservedTables.size}`);

  if (errors.length > 0) {
    console.error('\n[FAIL] Schema drift detected:');
    for (const err of errors) {
      console.error(` - ${err}`);
    }
    process.exit(1);
  }

  console.log('Summary: 0 schema drift issues [STRICT PASS].');
}

main();
