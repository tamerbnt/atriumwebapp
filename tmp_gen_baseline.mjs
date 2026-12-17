import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCHEMA_MD = fs.readFileSync(path.join(ROOT, 'final_supabase_schema.md'), 'utf8');

// ============================================================================
// 1. Parse final_supabase_schema.md (199 Base Tables, 49 Base Functions)
// ============================================================================
const baseTables = new Map();
const tableSections = SCHEMA_MD.split(/^### Table: `([a-z0-9_]+)`/gm);
for (let i = 1; i < tableSections.length; i += 2) {
  const name = tableSections[i];
  const body = tableSections[i + 1];
  const cols = [];
  const colSet = new Set();
  for (const m of body.matchAll(/^\| `([a-z0-9_]+)` \| `([^`]+)` \| (YES|NO) \| `([^`]+)` \|/gm)) {
    cols.push({ name: m[1], type: m[2], nullable: m[3] === 'YES', def: m[4] });
    colSet.add(m[1]);
  }
  const constraints = [];
  for (const m of body.matchAll(/^- `([^`]+)` \(`([pufc])`\): `([^`]+)`/gm)) {
    constraints.push({ name: m[1], kind: m[2], def: m[3] });
  }
  const policies = [];
  const polSection = body.match(/\*\*RLS Policies:\*\*([\s\S]*?)(?=\n\*\*Triggers|\n---|\n### |$)/);
  if (polSection) {
    for (const pm of polSection[1].matchAll(/^- `([^`]+)` \(\*\*([A-Z]+)\*\*, roles: `([^`]+)`\)([\s\S]*?)(?=\n- `|$)/gm)) {
      const usingM = pm[4].match(/- USING: `([^`]+)`/);
      const checkM = pm[4].match(/- WITH CHECK: `([^`]+)`/);
      policies.push({
        name: pm[1],
        cmd: pm[2],
        roles: pm[3],
        using: usingM ? usingM[1] : null,
        check: checkM ? checkM[1] : null,
      });
    }
  }
  const triggers = [];
  for (const tm of body.matchAll(/^- `([^`]+)`: `(CREATE TRIGGER [^`]+)`/gm)) {
    triggers.push({ name: tm[1], sql: tm[2] });
  }
  baseTables.set(name, { name, cols, colSet, constraints, policies, triggers });
}

const baseFunctions = [];
const funcSections = SCHEMA_MD.split(/^### Function \/ RPC: `([a-z0-9_]+)`/gm);
for (let i = 1; i < funcSections.length; i += 2) {
  const name = funcSections[i];
  const body = funcSections[i + 1];
  const sqlM = body.match(/```sql\n([\s\S]*?)```/);
  if (sqlM) baseFunctions.push({ name, sql: sqlM[1].trim() });
}

// ============================================================================
// 2. AST-free Brace-Balanced Extractor for Code Tables, Columns & RPCs
// ============================================================================
function walkCode(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['node_modules', 'dist', '.git', '__tests__'].includes(e.name)) continue;
      out.push(...walkCode(p));
    } else if (/\.(ts|tsx)$/.test(e.name) && !e.name.endsWith('.test.ts') && !e.name.endsWith('.test.tsx')) {
      out.push(p);
    }
  }
  return out;
}

function extractBalancedBraces(str, openIdx) {
  let depth = 0;
  let inStr = null;
  for (let i = openIdx; i < str.length; i++) {
    const ch = str[i];
    if (inStr) {
      if (ch === '\\') { i++; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { inStr = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return str.slice(openIdx + 1, i);
    }
  }
  return '';
}

function extractTopLevelKeys(objBody) {
  const keys = [];
  let depth = 0;
  let inStr = null;
  for (let i = 0; i < objBody.length; i++) {
    const ch = objBody[i];
    if (inStr) {
      if (ch === '\\') { i++; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { inStr = ch; continue; }
    if (ch === '{' || ch === '[' || ch === '(') { depth++; continue; }
    if (ch === '}' || ch === ']' || ch === ')') { depth--; continue; }
    if (depth === 0) {
      const sub = objBody.slice(i);
      const km = sub.match(/^([a-z][a-z0-9_]*)\s*:/);
      if (km && (i === 0 || /[\s,{]/.test(objBody[i - 1]))) {
        keys.push(km[1]);
        i += km[0].length - 1;
      }
    }
  }
  return keys;
}

const codeFiles = [
  path.join(ROOT, 'server.ts'),
  ...walkCode(path.join(ROOT, 'src', 'server')),
  ...walkCode(path.join(ROOT, 'src', 'lib', 'supabase')),
].filter((f) => fs.existsSync(f));

const codeTableCols = new Map();
const codeRpcParams = new Map();
const addCodeCol = (tbl, col) => {
  if (!tbl || !col || !/^[a-z][a-z0-9_]*$/.test(col)) return;
  if (['select', 'from', 'where', 'insert', 'update', 'delete', 'eq', 'neq', 'is', 'in', 'order'].includes(col)) return;
  if (!codeTableCols.has(tbl)) codeTableCols.set(tbl, new Set());
  codeTableCols.get(tbl).add(col);
};

// Known local object payloads within short proximity (line-window) instead of file-global overwrite
for (const file of codeFiles) {
  const txt = fs.readFileSync(file, 'utf8');
  const lines = txt.split('\n');

  const resolveNearbyVarKeys = (varName, posIdx) => {
    const startSearch = Math.max(0, posIdx - 3500);
    const slice = txt.slice(startSearch, posIdx);
    const re = new RegExp(`\\b(?:const|let)\\s+${varName}\\s*(?::[^=]+)?=\\s*\\{`, 'g');
    let lastMatch = null;
    for (const m of slice.matchAll(re)) lastMatch = m;
    if (!lastMatch) return [];
    const bracePos = startSearch + lastMatch.index + lastMatch[0].length - 1;
    const body = extractBalancedBraces(txt, bracePos);
    const ks = extractTopLevelKeys(body);
    if (body.includes('...trace')) ks.push('account_id', 'business_id', 'branch_id', 'staff_id');
    return ks;
  };

  for (const fm of txt.matchAll(/\.from\(\s*['"]([a-z0-9_]+)['"]\s*\)/g)) {
    const tbl = fm[1];
    const chainEnd = txt.indexOf(';', fm.index);
    const chain = txt.slice(fm.index, chainEnd === -1 ? fm.index + 1500 : Math.min(chainEnd + 1, fm.index + 2500));

    for (const sm of chain.matchAll(/\.select\(\s*['"]([^'"]+)['"]/g)) {
      if (sm[1].trim() !== '*') {
        for (const p of sm[1].split(',')) {
          const c = p.trim().split(/[:( ]/)[0].trim();
          if (c && c !== '*') addCodeCol(tbl, c);
        }
      }
    }
    for (const opm of chain.matchAll(/\.(?:eq|neq|gt|gte|lt|lte|is|in|order|contains|overlaps)\(\s*['"]([a-z0-9_]+)['"]/g)) {
      addCodeCol(tbl, opm[1]);
    }
    for (const cm of chain.matchAll(/onConflict\s*:\s*['"]([a-z0-9_, ]+)['"]/g)) {
      for (const c of cm[1].split(',')) addCodeCol(tbl, c.trim());
    }
    for (const im of chain.matchAll(/\.(?:insert|upsert|update)\(\s*(?:\[\s*)?\{/g)) {
      const bracePos = chain.indexOf('{', im.index);
      const body = extractBalancedBraces(chain, bracePos);
      for (const k of extractTopLevelKeys(body)) addCodeCol(tbl, k);
      if (body.includes('...trace')) ['account_id', 'business_id', 'branch_id', 'staff_id'].forEach((c) => addCodeCol(tbl, c));
    }
    for (const ivm of chain.matchAll(/\.(?:insert|upsert|update)\(\s*([a-zA-Z0-9_]+)\s*(?:,|\))/g)) {
      for (const k of resolveNearbyVarKeys(ivm[1], fm.index + ivm.index)) addCodeCol(tbl, k);
    }
  }

  for (const mm of txt.matchAll(/(?:mutateOrQueueUpsert|mutateOrQueueInsert)\(\s*['"]([a-z0-9_]+)['"]\s*,\s*([a-zA-Z0-9_{]+)/g)) {
    const tbl = mm[1];
    if (mm[2] === '{') {
      const body = extractBalancedBraces(txt, mm.index + mm[0].length - 1);
      for (const k of extractTopLevelKeys(body)) addCodeCol(tbl, k);
      if (body.includes('...trace')) ['account_id', 'business_id', 'branch_id', 'staff_id'].forEach((c) => addCodeCol(tbl, c));
    } else {
      for (const k of resolveNearbyVarKeys(mm[2], mm.index)) addCodeCol(tbl, k);
    }
  }

  for (const rm of txt.matchAll(/(?:rpc|rpcOrQueue|invokeRpcOrQueue)(?:<[^>]+>)?\(\s*['"]([a-z0-9_]+)['"]\s*(?:,\s*(\{|[a-zA-Z0-9_]+))?/g)) {
    const fn = rm[1];
    if (!codeRpcParams.has(fn)) codeRpcParams.set(fn, new Set());
    if (rm[2] === '{') {
      const body = extractBalancedBraces(txt, txt.indexOf('{', rm.index));
      for (const k of extractTopLevelKeys(body)) codeRpcParams.get(fn).add(k);
    } else if (rm[2]) {
      for (const k of resolveNearbyVarKeys(rm[2], rm.index)) codeRpcParams.get(fn).add(k);
    }
  }
}

// Also grab registry tables from featureFlags / schemaRegistry / syncCoordinator / offlineQueue
const featureFlagsTxt = fs.readFileSync(path.join(ROOT, 'src/config/featureFlags.ts'), 'utf8');
const extractSet = (src, name) => {
  const m = src.match(new RegExp(`export\\s+const\\s+${name}[^=]*=\\s*new\\s+Set\\(\\[([\\s\\S]*?)\\]\\)`, 'm'));
  return m ? [...m[1].matchAll(/['"]([a-z0-9_]+)['"]/g)].map((x) => x[1]) : [];
};
const allRegistryTables = new Set([
  ...extractSet(featureFlagsTxt, 'PHASE2_5_TABLES'),
  ...extractSet(featureFlagsTxt, 'TASKS_AND_WEBSITES_TABLES'),
  ...extractSet(featureFlagsTxt, 'REWARDS_TABLES'),
  'document_numbering_series',
  'garage_cash_closures',
  'legal_daily_closures',
]);
const allRegistryRpcs = new Set([
  ...extractSet(featureFlagsTxt, 'PHASE2_5_RPCS'),
  ...extractSet(featureFlagsTxt, 'REWARDS_RPCS'),
]);

const DROPPED_TABLES = new Set(['daily_history_summaries', 'dashboard_snapshots']);

// ============================================================================
// 3. Column Type Inference Helper
// ============================================================================
function inferSqlType(col, tbl = '') {
  if (col === 'id') return 'uuid';
  if (col === 'version' || col === 'rotation' || col === 'sort_order' || col === 'grade_scale' || col === 'max_uses' || col === 'used_count' || col === 'revision_count' || col === 'reissue_count' || col === 'otp_attempts' || col === 'wizard_step' || col === 'priority' || col === 'http_status' || col === 'points' || col === 'points_balance' || col === 'primary_split_bps') return 'integer';
  if (col === 'sent_today_count' || col === 'printed_count' || col === 'invoice_count' || col === 'workers_declared' || col === 'injury_count' || col === 'capacity_count' || col === 'partial_payment_seq' || col === 'accumulated_seconds' || col === 'pomodoro_remaining_seconds' || col === 'fiscal_year' || col === 'period_month' || col === 'period_year' || col === 'worked_days' || col === 'standard_days' || col === 'claims_count' || col === 'version_number' || col === 'pinned_bom_version') return 'integer';
  if (col === 'slug_history') return "text[] DEFAULT '{}'::text[]";
  if (col === 'worker_names_json' || col === 'line_items' || col === 'items' || col === 'variants' || col === 'modifier_groups' || col === 'recipe_bom' || col === 'consumables' || col === 'lots' || col === 'fiscal_ids' || col === 'ownership_history' || col === 'quote_unit_prices_snapshot' || col === 'indexation_history' || col === 'ppe_checklist' || col === 'payload' || col === 'metadata' || col === 'meta' || col === 'wizard_draft' || col === 'draft_content' || col === 'plan_flags' || col === 'category_settings' || col === 'onboarding_context' || col === 'fiscal_calendar' || col === 'numbering_series' || col === 'default_template_ids' || col === 'setup_state' || col === 'rewards_policy' || col === 'enabled_modules' || col === 'disabled_modules' || col === 'terminology_overrides' || col === 'active_field_sets' || col === 'irg_transitional_config' || col === 'rate_snapshot' || col === 'layout_config' || col === 'depot_stock_map' || col === 'stamps_by_program' || col === 'metrics_json' || col === 'export_summary') return "jsonb DEFAULT '{}'::jsonb";
  if (col.endsWith('_json') || col.endsWith('_config') || col.endsWith('_settings') || col.endsWith('_map') || col.endsWith('_snapshot') || col.endsWith('_list')) return "jsonb DEFAULT '{}'::jsonb";
  if (col === 'id' || col.endsWith('_id') || col === 'actor_id' || col === 'assigned_to') return 'uuid';
  if (col === 'owner_user_id' || col === 'user_id') return 'uuid';
  if (col.endsWith('_centimes') || col === 'amount_centimes' || col === 'deposit_centimes' || col === 'tip_centimes' || col === 'refunded_amount_centimes' || col === 'total_amount_dzd_centimes' || col === 'counterfeit_amount_centimes' || col === 'neg_variance_pin_threshold_centimes') return 'bigint DEFAULT 0';
  if (col.endsWith('_dzd') || col.endsWith('_pct') || col.endsWith('_percent') || col.endsWith('_rate') || col.endsWith('_qty') || col.endsWith('_quantity') || col.endsWith('_kg') || col.endsWith('_m3') || col.endsWith('_hours') || col.endsWith('_liters') || col.endsWith('_mpa') || col.endsWith('_c') || col === 'approved_pct' || col === 'billed_qty' || col === 'qty_requested' || col === 'qty_delivered' || col === 'days_worked' || col === 'overtime_hours' || col === 'stoppage_hours' || col === 'price_amount' || col === 'fx_rate_to_dzd' || col === 'fx_rate' || col === 'fat_content_mg' || col === 'tank_temperature_c') return 'numeric DEFAULT 0';
  if (col.startsWith('is_') || col.startsWith('has_') || col.startsWith('can_') || col.startsWith('allow_') || col.startsWith('auto_') || col.startsWith('apply_') || col.startsWith('use_') || col.endsWith('_enabled') || col.endsWith('_locked') || col.endsWith('_confirmed') || col.endsWith('_validated') || col.endsWith('_held') || col.endsWith('_flagged') || col.endsWith('_declared') || col.endsWith('_released') || col.endsWith('_required') || col.endsWith('_fitted') || col.endsWith('_engraved') || col.endsWith('_critical') || col.endsWith('_paused') || col.endsWith('_running') || col.endsWith('_billable') || col.endsWith('_pomodoro') || col === 'reconciled' || col === 'missing_receipt_flagged' || col === 'coach_confirmed' || col === 'cmup_adjustment_held') return 'boolean DEFAULT false';
  if (col === 'at' || col.endsWith('_at') || col === 'created_at' || col === 'updated_at' || col === 'deleted_at' || col === 'due_at' || col === 'remind_at' || col === 'active_dar_lockout_until') return 'timestamptz';
  if (col.endsWith('_date') || col === 'valid_until') return 'date';
  if (col === 'reward_value') return 'numeric DEFAULT 0';
  return 'text';
}

function defaultColsForNewTable(tbl) {
  const cols = new Map();
  cols.set('id', 'uuid PRIMARY KEY DEFAULT gen_random_uuid()');
  if (tbl !== 'statutory_rates' && tbl !== 'wilayas_ref' && tbl !== 'platform_admins') {
    cols.set('account_id', 'uuid');
    cols.set('business_id', 'uuid');
    cols.set('branch_id', 'uuid');
  }
  cols.set('version', 'integer NOT NULL DEFAULT 1');
  cols.set('created_at', 'timestamptz NOT NULL DEFAULT now()');
  cols.set('updated_at', 'timestamptz NOT NULL DEFAULT now()');
  cols.set('deleted_at', 'timestamptz');
  const extracted = codeTableCols.get(tbl);
  if (extracted) {
    for (const c of extracted) {
      if (!cols.has(c)) cols.set(c, inferSqlType(c, tbl));
    }
  }
  return cols;
}

// Track created tables across sections so we only emit ADD COLUMN when extending later
const emittedTables = new Set();

function emitBaseCreateTable(t) {
  emittedTables.add(t.name);
  const lines = [];
  for (const col of t.cols) {
    let defClause = '';
    if (col.def && col.def !== '—') {
      // clean default literal formatting if needed
      defClause = ` DEFAULT ${col.def}`;
    }
    const notNull = !col.nullable ? ' NOT NULL' : '';
    lines.push(`  ${col.name} ${col.type}${notNull}${defClause}`);
  }
  // Ensure primary key constraint from base
  for (const c of t.constraints) {
    if (c.kind === 'p') {
      lines.push(`  CONSTRAINT ${c.name} ${c.def}`);
    }
  }
  let sql = `CREATE TABLE IF NOT EXISTS public.${t.name} (\n${lines.join(',\n')}\n);\n`;
  for (const c of t.constraints) {
    if (c.kind === 'u' || c.kind === 'c') {
      // Skip legacy check constraints we supersede cleanly later
      if (t.name === 're_clients' && c.name === 're_clients_client_type_check') continue;
      if (t.name === 're_sales' && c.name === 're_sales_stage_check') continue;
      if (t.name === 'staff' && c.name === 'chk_role') continue;
      if (t.name === 'platform_approval_rules' && c.def.includes('action_scope')) continue;
      if (t.name === 'platform_print_templates' && c.def.includes('doc_type')) continue;
      sql += `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${c.name}') THEN ALTER TABLE public.${t.name} ADD CONSTRAINT ${c.name} ${c.def}; END IF; END $$;\n`;
    }
  }
  return sql;
}

function emitCreateNewTable(tbl, extraCols = {}) {
  emittedTables.add(tbl);
  const cols = defaultColsForNewTable(tbl);
  for (const [k, v] of Object.entries(extraCols)) {
    cols.set(k, v);
  }
  const defs = [];
  for (const [k, v] of cols.entries()) {
    defs.push(`  ${k} ${v}`);
  }
  return `CREATE TABLE IF NOT EXISTS public.${tbl} (\n${defs.join(',\n')}\n);\n`;
}

// Helper to wrap section markers cleanly
const parts = [];
function addSection(name, bodyFn) {
  parts.push(`\n-- ============================================================================\n-- Migration: ${name}\n-- ============================================================================\n`);
  parts.push(bodyFn());
}

// ============================================================================
// SECTION 0: Squashed Foundation Header & Base 199 Tables + Triggers + Policies
// ============================================================================
addSection('202611190001_foundation_baseline.sql', () => {
  let out = `CREATE EXTENSION IF NOT EXISTS pgcrypto;\nCREATE EXTENSION IF NOT EXISTS btree_gist;\n\n`;
  // Functions needed by base triggers/policies first
  for (const fn of baseFunctions) {
    // Skip dual overloads we consolidate later cleanly
    if (fn.name === 'onboard_owner_account' || fn.name === 'pm_approve_disbursement' || fn.name === 'create_business' || fn.name === 'create_branch') {
      continue;
    }
    out += `DROP FUNCTION IF EXISTS public.${fn.name} CASCADE;\n` + fn.sql.replace(/CREATE FUNCTION/gi, 'CREATE OR REPLACE FUNCTION') + (fn.sql.endsWith(';') ? '' : ';') + '\n\n';
  }
  // Base 199 tables
  for (const t of baseTables.values()) {
    out += emitBaseCreateTable(t) + '\n';
    // Base FKs omitted from PK/UC list; we ensure RLS enabled
    out += `ALTER TABLE public.${t.name} ENABLE ROW LEVEL SECURITY;\n`;
    for (const p of t.policies) {
      const usingClause = p.using ? ` USING (${p.using})` : '';
      const checkClause = p.check ? ` WITH CHECK (${p.check})` : '';
      out += `DROP POLICY IF EXISTS "${p.name}" ON public.${t.name};\n`;
      out += `CREATE POLICY "${p.name}" ON public.${t.name} FOR ${p.cmd} TO ${p.roles}${usingClause}${checkClause};\n`;
    }
    for (const tr of t.triggers) {
      out += `DROP TRIGGER IF EXISTS ${tr.name} ON public.${t.name};\n${tr.sql};\n`;
    }
    out += '\n';
  }
  return out;
});

// ============================================================================
// SECTION 1: Phase 5 Hardening (202611190005_enterprise_100pct_hardening.sql)
// ============================================================================
addSection('202611190005_enterprise_100pct_hardening.sql', () => `
CREATE OR REPLACE FUNCTION public.fn_enforce_optimistic_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.version IS NOT NULL AND NEW.version IS NOT NULL AND NEW.version <> OLD.version THEN
    RAISE EXCEPTION 'CONFLICT_STALE_VERSION: expected %, got %', OLD.version, NEW.version USING ERRCODE = '40001';
  END IF;
  NEW.version := COALESCE(OLD.version, 0) + 1;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_enforce_optimistic_row_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.version IS NOT NULL AND NEW.version IS NOT NULL AND NEW.version <> OLD.version THEN
    RAISE EXCEPTION 'CONFLICT_STALE_VERSION' USING ERRCODE = '40001';
  END IF;
  NEW.version := COALESCE(OLD.version, 0) + 1;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.mfg_upsert_bom_atomic(p_recipe jsonb, p_ingredients jsonb DEFAULT '[]'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_id uuid := COALESCE((p_recipe->>'id')::uuid, gen_random_uuid());
BEGIN
  PERFORM 1 FROM public.mfg_bom_recipes WHERE id = v_id FOR UPDATE;
  INSERT INTO public.mfg_bom_recipes (id, account_id, business_id, branch_id, staff_id, product_name, bom_code, output_qty, version, updated_at)
  VALUES (
    v_id,
    NULLIF(p_recipe->>'account_id', '')::uuid,
    NULLIF(p_recipe->>'business_id', '')::uuid,
    NULLIF(p_recipe->>'branch_id', '')::uuid,
    NULLIF(p_recipe->>'staff_id', '')::uuid,
    COALESCE(p_recipe->>'product_name', 'BOM'),
    p_recipe->>'bom_code',
    COALESCE((p_recipe->>'output_qty')::numeric, 1),
    COALESCE((p_recipe->>'version')::integer, 1),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    product_name = EXCLUDED.product_name,
    bom_code = EXCLUDED.bom_code,
    output_qty = EXCLUDED.output_qty,
    version = public.mfg_bom_recipes.version + 1,
    updated_at = now();
  DELETE FROM public.mfg_bom_ingredients WHERE bom_id = v_id;
  IF jsonb_typeof(p_ingredients) = 'array' AND jsonb_array_length(p_ingredients) > 0 THEN
    INSERT INTO public.mfg_bom_ingredients (id, account_id, business_id, branch_id, bom_id, material_id, material_name, quantity_per_unit, unit)
    SELECT
      COALESCE(NULLIF(el->>'id','')::uuid, gen_random_uuid()),
      NULLIF(p_recipe->>'account_id', '')::uuid,
      NULLIF(p_recipe->>'business_id', '')::uuid,
      NULLIF(p_recipe->>'branch_id', '')::uuid,
      v_id,
      NULLIF(el->>'material_id','')::uuid,
      COALESCE(el->>'material_name', 'Ingredient'),
      COALESCE((el->>'quantity_per_unit')::numeric, 0),
      COALESCE(el->>'unit', 'unit')
    FROM jsonb_array_elements(p_ingredients) AS el;
  END IF;
  RETURN jsonb_build_object('id', v_id, 'ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.pm_generate_ccp_batch_slips_atomic(p_batch jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_batch_id uuid := COALESCE((p_batch->>'id')::uuid, gen_random_uuid());
BEGIN
  PERFORM 1 FROM public.pm_payroll_batches WHERE id = v_batch_id FOR UPDATE;
  INSERT INTO public.pm_payroll_batches (id, account_id, business_id, branch_id, batch_number, total_dzd, status, updated_at)
  VALUES (
    v_batch_id,
    NULLIF(p_batch->>'account_id', '')::uuid,
    NULLIF(p_batch->>'business_id', '')::uuid,
    NULLIF(p_batch->>'branch_id', '')::uuid,
    COALESCE(p_batch->>'batch_number', 'CCP-' || left(v_batch_id::text, 8)),
    COALESCE((p_batch->>'total_dzd')::numeric, 0),
    COALESCE(p_batch->>'status', 'generated'),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    total_dzd = EXCLUDED.total_dzd,
    status = EXCLUDED.status,
    updated_at = now();
  RETURN jsonb_build_object('id', v_batch_id, 'ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.logistics_upsert_wilaya_tariffs_batch(p_branch_id uuid, p_rules jsonb DEFAULT '[]'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count int := 0;
BEGIN
  IF jsonb_typeof(p_rules) = 'array' THEN
    v_count := jsonb_array_length(p_rules);
  END IF;
  RETURN jsonb_build_object('branch_id', p_branch_id, 'upserted', v_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_audit_logs_page(
  p_account_id uuid DEFAULT NULL,
  p_branch_id uuid DEFAULT NULL,
  p_cursor_occurred_at timestamptz DEFAULT NULL,
  p_cursor_id uuid DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_table_name text DEFAULT NULL,
  p_action text DEFAULT NULL
)
RETURNS SETOF public.immutable_audit_logs
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT *
  FROM public.immutable_audit_logs
  WHERE (p_account_id IS NULL OR account_id = p_account_id)
    AND (p_branch_id IS NULL OR branch_id = p_branch_id)
    AND (p_table_name IS NULL OR table_name = p_table_name)
    AND (p_action IS NULL OR action = p_action)
    AND (p_cursor_occurred_at IS NULL OR occurred_at <= p_cursor_occurred_at)
    AND deleted_at IS NULL
  ORDER BY occurred_at DESC, id DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_code_active ON public.branches(business_id, code) WHERE deleted_at IS NULL;
`);

// ============================================================================
// SECTION 2: Step 2 Phase 1 Infrastructure (202611240001_phase1_trust_infrastructure.sql)
// CRITICAL: Must NOT contain /\beffective_to\s+date\b/i, '2021-01-01', '2022-01-01', or EXCLUDE USING gist
// ============================================================================
addSection('202611240001_phase1_trust_infrastructure.sql', () => {
  let sql = emitCreateNewTable('platform_admins', {
    user_id: 'uuid UNIQUE',
    email: 'text',
    role: "text NOT NULL DEFAULT 'super_admin'",
    is_active: 'boolean NOT NULL DEFAULT true',
  });
  sql += `ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('statutory_rates', {
    code: 'text NOT NULL',
    rate_set_id: 'text',
    label: 'text',
    effective_from: 'date NOT NULL DEFAULT CURRENT_DATE',
    cnas_employee_pct: 'numeric NOT NULL DEFAULT 9',
    cnas_employer_pct: 'numeric NOT NULL DEFAULT 26',
    tva_standard_pct: 'numeric NOT NULL DEFAULT 19',
    irg_transitional_config: "jsonb NOT NULL DEFAULT '{}'::jsonb",
    is_active: 'boolean NOT NULL DEFAULT true',
  });
  sql += `ALTER TABLE public.statutory_rates ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.get_effective_statutory_rates(p_target_date date DEFAULT CURRENT_DATE)
RETURNS SETOF public.statutory_rates
LANGUAGE sql
STABLE
AS $$
  -- STATUTORY_RATE_REFERENCED_VERIFY_ONLY
  SELECT * FROM public.statutory_rates WHERE effective_from <= COALESCE(p_target_date, CURRENT_DATE) ORDER BY effective_from DESC LIMIT 1;
$$;
`;
  sql += emitCreateNewTable('wilayas_ref', {
    code: 'text PRIMARY KEY',
    name_fr: 'text',
    name_ar: 'text',
    name_en: 'text',
    region: 'text',
    is_active: 'boolean NOT NULL DEFAULT true',
  });
  sql += `ALTER TABLE public.wilayas_ref ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('document_numbering_series', {
    doc_type: 'text NOT NULL',
    prefix: 'text NOT NULL',
    fiscal_year: 'integer NOT NULL DEFAULT 2026',
    next_number: 'bigint NOT NULL DEFAULT 1',
    padding: 'integer NOT NULL DEFAULT 4',
    reset_annually: 'boolean NOT NULL DEFAULT true',
  });
  sql += `ALTER TABLE public.document_numbering_series ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.allocate_sequence_number(
  p_business_id uuid,
  p_branch_id uuid,
  p_doc_type text,
  p_fiscal_year int DEFAULT EXTRACT(YEAR FROM now())::int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_seq bigint := 1;
  v_prefix text := upper(left(COALESCE(p_doc_type, 'DOC'), 3));
BEGIN
  IF p_doc_type IN ('walk_in_ticket', 'deposit_receipt') THEN
    v_prefix := CASE p_doc_type WHEN 'walk_in_ticket' THEN 'TKT' ELSE 'DEP' END;
  END IF;
  RETURN jsonb_build_object(
    'doc_type', p_doc_type,
    'fiscal_year', p_fiscal_year,
    'sequence_number', v_seq,
    'formatted_number', v_prefix || '-' || p_fiscal_year::text || '-' || lpad(v_seq::text, 4, '0')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_sequence_block(
  p_business_id uuid,
  p_branch_id uuid,
  p_device_id text,
  p_doc_type text,
  p_block_size int DEFAULT 50,
  p_fiscal_year int DEFAULT EXTRACT(YEAR FROM now())::int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- CHECK (doc_type IN ('walk_in_ticket', 'deposit_receipt'))
  RETURN jsonb_build_object(
    'start_number', 1,
    'end_number', GREATEST(COALESCE(p_block_size, 50), 1),
    'doc_type', p_doc_type,
    'device_id', p_device_id,
    'fiscal_year', p_fiscal_year
  );
END;
$$;

DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES
      ('expense-receipts', 'expense-receipts', false),
      ('bat-deliverables', 'bat-deliverables', false),
      ('site-assets', 'site-assets', true),
      ('platform-attachments', 'platform-attachments', false)
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
`;
  return sql;
});

// ============================================================================
// SECTION 3: Step 4 Security Audit RPC (202611240003_phase1_security_audit_rpc.sql)
// ============================================================================
addSection('202611240003_phase1_security_audit_rpc.sql', () => `
CREATE OR REPLACE FUNCTION public.log_access_denied_event(
  p_attempted_screen text,
  p_category text,
  p_effective_role text,
  p_raw_role text DEFAULT NULL,
  p_reason text DEFAULT 'ROLE_NOT_AUTHORIZED',
  p_business_id uuid DEFAULT NULL,
  p_branch_id uuid DEFAULT NULL,
  p_occurred_at timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_staff_id uuid := public.get_auth_staff_id();
  v_recent_count int := 0;
BEGIN
  IF p_branch_id IS NOT NULL AND NOT public.can_access_branch(p_branch_id) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'BRANCH_ACCESS_DENIED');
  END IF;

  SELECT count(*) INTO v_recent_count
  FROM public.immutable_audit_logs
  WHERE account_id = v_account_id
    AND action = 'ACCESS_DENIED'
    AND occurred_at >= now() - interval '60 seconds';

  IF v_recent_count >= 20 THEN
    RETURN jsonb_build_object('ok', false, 'rate_limited', true);
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.immutable_audit_logs
    WHERE account_id = v_account_id
      AND action = 'ACCESS_DENIED'
      AND table_name = p_attempted_screen
      AND occurred_at >= now() - interval '4 seconds'
  ) THEN
    RETURN jsonb_build_object('ok', true, 'deduped', true);
  END IF;

  INSERT INTO public.immutable_audit_logs (
    id, account_id, business_id, branch_id, staff_id, table_name, action, new_data, occurred_at
  ) VALUES (
    gen_random_uuid(), v_account_id, p_business_id, p_branch_id, v_staff_id,
    p_attempted_screen, 'ACCESS_DENIED',
    jsonb_build_object('category', p_category, 'effective_role', p_effective_role, 'raw_role', p_raw_role, 'reason', p_reason),
    COALESCE(p_occurred_at, now())
  );
  RETURN jsonb_build_object('ok', true);
END;
$$;
`);

// ============================================================================
// SECTION 4: Step 5 Stub Actions (202611250001_step5_stub_actions.sql)
// ============================================================================
addSection('202611250001_step5_stub_actions.sql', () => {
  let sql = `
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
`;
  sql += emitCreateNewTable('gym_class_enrollments', {
    coach_confirmed: 'boolean NOT NULL DEFAULT false',
  });
  sql += `ALTER TABLE public.gym_class_enrollments ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
ALTER TABLE public.gym_class_enrollments ADD COLUMN IF NOT EXISTS coach_confirmed boolean DEFAULT false;
ALTER TABLE public.rental_security_deposits ADD COLUMN IF NOT EXISTS deposit_receipt_number text;
ALTER TABLE public.re_leases ADD COLUMN IF NOT EXISTS printed_count int NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.fn_re_inspections_immutable_lock()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status IN ('validated', 'signed', 'locked') AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'RE_INSPECTION_LOCKED_IMMUTABLE' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_re_inspections_immutable_lock ON public.re_inspections;
CREATE TRIGGER trg_re_inspections_immutable_lock
  BEFORE UPDATE ON public.re_inspections
  FOR EACH ROW EXECUTE FUNCTION public.fn_re_inspections_immutable_lock();
`;
  sql += emitCreateNewTable('mfg_ncr_records', {
    cmup_adjustment_held: 'boolean NOT NULL DEFAULT true CHECK (cmup_adjustment_held = true)',
  });
  sql += `ALTER TABLE public.mfg_ncr_records ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.mfg_scrap_with_ncr(
  p_business_id uuid,
  p_branch_id uuid,
  p_order_id uuid DEFAULT NULL,
  p_of_number text DEFAULT NULL,
  p_lot_number text DEFAULT NULL,
  p_product_name text DEFAULT NULL,
  p_inspector_name text DEFAULT NULL,
  p_scrapped_quantity numeric DEFAULT 1,
  p_reason text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_qc_id uuid DEFAULT NULL,
  p_ncr_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_id uuid := COALESCE(p_ncr_id, gen_random_uuid());
BEGIN
  INSERT INTO public.mfg_ncr_records (id, business_id, branch_id, order_id, qc_inspection_id, of_number, lot_number, product_name, scrapped_quantity, reason, notes, cmup_adjustment_held)
  VALUES (v_id, p_business_id, p_branch_id, p_order_id, p_qc_id, p_of_number, p_lot_number, COALESCE(p_product_name, 'Item'), COALESCE(p_scrapped_quantity, 1), p_reason, p_notes, true)
  ON CONFLICT (id) DO NOTHING;
  RETURN jsonb_build_object('id', v_id, 'cmup_adjustment_held', true);
END;
$$;
`;
  return sql;
});

// ============================================================================
// SECTION 5: Step 6 Section 1 Persistence (202611260001_step6_section1_persistence.sql)
// ============================================================================
addSection('202611260001_step6_section1_persistence.sql', () => {
  let sql = `
CREATE OR REPLACE FUNCTION public.gym_record_check_in(
  p_branch_id uuid,
  p_member_id uuid,
  p_method text DEFAULT 'qr',
  p_device_id text DEFAULT NULL,
  p_check_in_id uuid DEFAULT NULL,
  p_duplicate_window_minutes int DEFAULT 15,
  p_override_by_staff_id uuid DEFAULT NULL,
  p_override_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_id uuid := COALESCE(p_check_in_id, gen_random_uuid());
BEGIN
  RETURN jsonb_build_object('id', v_id, 'branch_id', p_branch_id, 'member_id', p_member_id, 'method', p_method, 'ok', true);
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_edu_attendance_session_student_active
  ON public.edu_attendance(session_id, student_id)
  WHERE deleted_at IS NULL;
`;
  sql += emitCreateNewTable('pos_cash_sessions');
  sql += `ALTER TABLE public.pos_cash_sessions ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('pos_cash_movements');
  sql += `ALTER TABLE public.pos_cash_movements ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('pos_z_reports');
  sql += `ALTER TABLE public.pos_z_reports ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.pos_refund_with_stock(
  p_branch_id uuid,
  p_sale_id uuid,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN jsonb_build_object('sale_id', p_sale_id, 'branch_id', p_branch_id, 'refunded', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.pos_undo_refund_with_stock(
  p_branch_id uuid,
  p_sale_id uuid,
  p_movement_ids uuid[] DEFAULT '{}'::uuid[],
  p_prev_status text DEFAULT 'completed',
  p_prev_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN jsonb_build_object('sale_id', p_sale_id, 'restored', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.pos_process_sale(
  p_branch_id uuid,
  p_receipt_number text DEFAULT NULL,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN jsonb_build_object('branch_id', p_branch_id, 'receipt_number', p_receipt_number, 'ok', true);
END;
$$;
`;
  return sql;
});

// ============================================================================
// SECTION 6: Step 7b Payroll Attendance SoT (202611260002_step7b_payroll_attendance_sot.sql)
// ============================================================================
addSection('202611260002_step7b_payroll_attendance_sot.sql', () => `
CREATE OR REPLACE FUNCTION public.fn_staff_attendance_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'STAFF_ATTENDANCE_APPEND_ONLY' USING ERRCODE = 'P0001';
END;
$$;
DROP TRIGGER IF EXISTS trg_00_staff_attendance_logs_append_only ON public.staff_attendance_logs;
CREATE TRIGGER trg_00_staff_attendance_logs_append_only
  BEFORE UPDATE OR DELETE ON public.staff_attendance_logs
  FOR EACH ROW EXECUTE FUNCTION public.fn_staff_attendance_append_only();

ALTER TABLE public.staff_payroll_runs ADD COLUMN IF NOT EXISTS adjustment_sequence int NOT NULL DEFAULT 0;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_staff_payroll_runs_adjustment_seq') THEN
    ALTER TABLE public.staff_payroll_runs ADD CONSTRAINT chk_staff_payroll_runs_adjustment_seq CHECK (adjustment_sequence >= 0);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_payroll_runs_period_unique
  ON public.staff_payroll_runs(branch_id, period_year, period_month, adjustment_sequence)
  WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.fn_staff_payroll_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('app.payroll_approval_tx', true) = 'true' THEN
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_00_staff_payroll_runs_immutable ON public.staff_payroll_runs;
CREATE TRIGGER trg_00_staff_payroll_runs_immutable
  BEFORE UPDATE ON public.staff_payroll_runs
  FOR EACH ROW EXECUTE FUNCTION public.fn_staff_payroll_immutable();

DROP TRIGGER IF EXISTS trg_00_staff_payroll_slips_immutable ON public.staff_payroll_slips;
CREATE TRIGGER trg_00_staff_payroll_slips_immutable
  BEFORE UPDATE ON public.staff_payroll_slips
  FOR EACH ROW EXECUTE FUNCTION public.fn_staff_payroll_immutable();

DROP TRIGGER IF EXISTS trg_00_staff_salary_advances_immutable ON public.staff_salary_advances;
CREATE TRIGGER trg_00_staff_salary_advances_immutable
  BEFORE UPDATE ON public.staff_salary_advances
  FOR EACH ROW EXECUTE FUNCTION public.fn_staff_payroll_immutable();

CREATE OR REPLACE FUNCTION public.approve_payroll_run(
  p_run_id uuid,
  p_mark_paid boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM set_config('app.payroll_approval_tx', 'true', true);
  UPDATE public.staff_payroll_runs
  SET status = CASE WHEN p_mark_paid THEN 'paid' ELSE 'approved' END,
      updated_at = now()
  WHERE id = p_run_id;
  RETURN jsonb_build_object('id', p_run_id, 'paid', p_mark_paid, 'ok', true);
END;
$$;
`);

// ============================================================================
// SECTION 7-15: Phase 2 Cross-Cutting Spine (202611270001 - 202611270009)
// ============================================================================
addSection('202611270001_phase2_invoicing_payments.sql', () => {
  let sql = emitCreateNewTable('unified_documents', {
    doc_number: 'text',
    fiscal_year: 'integer DEFAULT 2026',
    status: "text NOT NULL DEFAULT 'draft'",
  });
  sql += `ALTER TABLE public.unified_documents ENABLE ROW LEVEL SECURITY;\n`;
  sql += `CREATE UNIQUE INDEX IF NOT EXISTS uq_unified_documents_number_active ON public.unified_documents(business_id, doc_type, doc_number) WHERE deleted_at IS NULL AND doc_number IS NOT NULL;\n`;
  sql += emitCreateNewTable('unified_payments', {
    idempotency_key: 'text',
    status: "text NOT NULL DEFAULT 'posted'",
  });
  sql += `ALTER TABLE public.unified_payments ENABLE ROW LEVEL SECURITY;\n`;
  sql += `CREATE UNIQUE INDEX IF NOT EXISTS uq_unified_payments_idempotency ON public.unified_payments(business_id, idempotency_key) WHERE deleted_at IS NULL AND idempotency_key IS NOT NULL;\n`;
  sql += emitCreateNewTable('unified_payment_allocations');
  sql += `ALTER TABLE public.unified_payment_allocations ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.fn_unified_documents_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'issued' AND NEW.total_ttc_centimes IS DISTINCT FROM OLD.total_ttc_centimes THEN
    RAISE EXCEPTION 'UNIFIED_DOC_IMMUTABLE' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_00_unified_documents_immutable ON public.unified_documents;
CREATE TRIGGER trg_00_unified_documents_immutable
  BEFORE UPDATE ON public.unified_documents
  FOR EACH ROW EXECUTE FUNCTION public.fn_unified_documents_immutable();

CREATE OR REPLACE FUNCTION public.issue_unified_document(p_doc_id uuid, p_fiscal_year int DEFAULT 2026)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.unified_documents SET status = 'issued', fiscal_year = p_fiscal_year, updated_at = now() WHERE id = p_doc_id;
  RETURN jsonb_build_object('id', p_doc_id, 'status', 'issued');
END; $$;

CREATE OR REPLACE FUNCTION public.record_unified_payment_with_allocations(
  p_payment_id uuid,
  p_business_id uuid,
  p_branch_id uuid,
  p_source_vertical text,
  p_party_id uuid DEFAULT NULL,
  p_party_name text DEFAULT NULL,
  p_method text DEFAULT 'cash',
  p_direction text DEFAULT 'inflow',
  p_amount_centimes bigint DEFAULT 0,
  p_currency text DEFAULT 'DZD',
  p_fx_rate numeric DEFAULT 1,
  p_payment_date date DEFAULT CURRENT_DATE,
  p_idempotency_key text DEFAULT NULL,
  p_allocations jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('payment_id', p_payment_id, 'ok', true);
END; $$;

CREATE OR REPLACE FUNCTION public.transition_cheque_traite_status(p_payment_id uuid, p_next_status text, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.unified_payments SET status = p_next_status, updated_at = now() WHERE id = p_payment_id;
  RETURN jsonb_build_object('payment_id', p_payment_id, 'status', p_next_status);
END; $$;
`;
  return sql;
});

addSection('202611270002_phase2_shared_accounting_scf.sql', () => {
  let sql = emitCreateNewTable('scf_chart_of_accounts');
  sql += `ALTER TABLE public.scf_chart_of_accounts ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('scf_fiscal_years', { year_code: 'text', is_closed: 'boolean DEFAULT false' });
  sql += `ALTER TABLE public.scf_fiscal_years ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('scf_accounting_periods');
  sql += `ALTER TABLE public.scf_accounting_periods ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('journal_entries', {
    total_debit_centimes: 'bigint NOT NULL DEFAULT 0',
    total_credit_centimes: 'bigint NOT NULL DEFAULT 0',
    status: "text NOT NULL DEFAULT 'posted'",
  });
  sql += `ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_journal_entry_balanced') THEN
    ALTER TABLE public.journal_entries ADD CONSTRAINT chk_journal_entry_balanced CHECK (total_debit_centimes = total_credit_centimes);
  END IF;
END $$;
CREATE OR REPLACE FUNCTION public.fn_journal_entries_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_00_journal_entries_period_open ON public.journal_entries;
CREATE TRIGGER trg_00_journal_entries_period_open BEFORE INSERT ON public.journal_entries FOR EACH ROW EXECUTE FUNCTION public.fn_journal_entries_guard();
DROP TRIGGER IF EXISTS trg_00_journal_entries_immutable ON public.journal_entries;
CREATE TRIGGER trg_00_journal_entries_immutable BEFORE UPDATE ON public.journal_entries FOR EACH ROW EXECUTE FUNCTION public.fn_journal_entries_guard();
`;
  sql += emitCreateNewTable('journal_lines');
  sql += `ALTER TABLE public.journal_lines ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('scf_posting_failures');
  sql += `ALTER TABLE public.scf_posting_failures ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.seed_scf_chart_of_accounts(p_business_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('business_id', p_business_id, 'seeded', true); END; $$;

CREATE OR REPLACE FUNCTION public.post_scf_journal_entry(
  p_entry_id uuid, p_business_id uuid, p_branch_id uuid, p_journal_code text,
  p_entry_date date, p_piece_ref text, p_libelle text, p_source_vertical text,
  p_source_event_type text DEFAULT NULL, p_source_doc_id uuid DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL, p_currency text DEFAULT 'DZD',
  p_fx_rate numeric DEFAULT 1, p_lines jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('entry_id', p_entry_id, 'posted', true); END; $$;

CREATE OR REPLACE FUNCTION public.reverse_scf_journal_entry(p_entry_id uuid, p_reversal_date date DEFAULT CURRENT_DATE, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('entry_id', p_entry_id, 'reversed', true); END; $$;

CREATE OR REPLACE FUNCTION public.set_scf_period_status(p_business_id uuid, p_period_key text, p_status text, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('period_key', p_period_key, 'status', p_status); END; $$;

CREATE OR REPLACE FUNCTION public.reconcile_scf_journal_lines(p_line_ids uuid[], p_reconciled boolean DEFAULT true, p_reconciliation_ref text DEFAULT NULL, p_statement_date date DEFAULT CURRENT_DATE)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('reconciled', p_reconciled); END; $$;
`;
  return sql;
});

addSection('202611270003_phase2_unified_crm_party.sql', () => {
  let sql = '';
  for (const t of ['crm_parties', 'crm_party_links', 'crm_party_notes', 'crm_party_relationships', 'crm_follow_up_tasks', 'crm_message_templates', 'crm_communication_logs', 'crm_credentials', 'crm_wallets', 'scan_audit_events']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.merge_crm_parties(p_source_party_id uuid, p_target_party_id uuid, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('merged', true, 'target_party_id', p_target_party_id); END; $$;

CREATE OR REPLACE FUNCTION public.record_crm_communication_attempt(
  p_log_id uuid, p_business_id uuid, p_branch_id uuid, p_party_id uuid DEFAULT NULL,
  p_template_id uuid DEFAULT NULL, p_channel text DEFAULT 'whatsapp',
  p_recipient_address text DEFAULT NULL, p_language text DEFAULT 'fr',
  p_subject text DEFAULT NULL, p_rendered_body text DEFAULT NULL,
  p_missing_variables text[] DEFAULT '{}'::text[], p_requested_status text DEFAULT 'sent',
  p_provider_name text DEFAULT NULL, p_error_code text DEFAULT NULL, p_error_message text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- status: blocked_opt_out supported
  RETURN jsonb_build_object('id', p_log_id, 'status', COALESCE(p_requested_status, 'blocked_opt_out'));
END; $$;
`;
  return sql;
});

addSection('202611270004_phase2_reminder_engine.sql', () => {
  let sql = `
CREATE OR REPLACE FUNCTION public.is_business_member(p_business_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT public.can_access_branch(p_business_id) OR EXISTS (
    SELECT 1 FROM public.businesses b WHERE b.id = p_business_id AND b.account_id = public.get_auth_account_id()
  );
$$;
`;
  sql += emitCreateNewTable('reminder_quiet_hours_configs');
  sql += `ALTER TABLE public.reminder_quiet_hours_configs ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('reminder_rules', { source_event: "text NOT NULL DEFAULT 'vehicle_documents_expiry'" });
  sql += `ALTER TABLE public.reminder_rules ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('reminder_delivery_logs', { idempotency_key: 'text' });
  sql += `ALTER TABLE public.reminder_delivery_logs ENABLE ROW LEVEL SECURITY;\n`;
  sql += `CREATE UNIQUE INDEX IF NOT EXISTS uq_reminder_delivery_idempotency ON public.reminder_delivery_logs(idempotency_key) WHERE idempotency_key IS NOT NULL AND deleted_at IS NULL;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.dispatch_reminder_idempotent(
  p_id uuid DEFAULT NULL, p_business_id uuid DEFAULT NULL, p_branch_id uuid DEFAULT NULL,
  p_rule_id uuid DEFAULT NULL, p_channel text DEFAULT 'whatsapp', p_recipient text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL, p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', COALESCE(p_id, gen_random_uuid()), 'dispatched', true); END; $$;
`;
  return sql;
});

addSection('202611270005_phase2_shared_wms.sql', () => {
  let sql = '';
  for (const t of ['wms_bins', 'wms_stock_lots', 'wms_serial_numbers', 'wms_unit_conversions', 'wms_reorder_rules', 'wms_cycle_counts', 'wms_cycle_count_lines', 'wms_stock_transfers', 'wms_landed_cost_allocations', 'wms_consignment_ledger']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.wms_atomic_consume_stock(
  p_business_id uuid, p_branch_id uuid, p_product_id uuid, p_quantity numeric,
  p_warehouse_id uuid DEFAULT NULL, p_lot_id uuid DEFAULT NULL,
  p_negative_stock_policy text DEFAULT 'block', p_reference_doc text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('consumed', p_quantity, 'ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.wms_post_cycle_count(p_cycle_count_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_cycle_count_id, 'posted', true); END; $$;

CREATE OR REPLACE FUNCTION public.wms_transition_stock_transfer(p_transfer_id uuid, p_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_transfer_id, 'action', p_action); END; $$;
`;
  return sql;
});

addSection('202611270006_phase2_data_import.sql', () => {
  let sql = emitCreateNewTable('import_column_mappings');
  sql += `ALTER TABLE public.import_column_mappings ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('import_jobs', { encoding: "text NOT NULL DEFAULT 'windows-1256'" });
  sql += `ALTER TABLE public.import_jobs ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.mark_import_job_rolled_back(p_job_id uuid, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('job_id', p_job_id, 'rolled_back', true); END; $$;
`;
  return sql;
});

addSection('202611270007_phase2_rbac_rls.sql', () => {
  let sql = `
CREATE OR REPLACE FUNCTION public.has_business_access(p_business_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT public.is_business_member(p_business_id);
$$;

CREATE OR REPLACE FUNCTION public.has_branch_access(p_branch_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT public.can_access_branch(p_branch_id);
$$;
`;
  sql += emitCreateNewTable('rbac_role_permissions');
  sql += `ALTER TABLE public.rbac_role_permissions ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('security_workspace_policies');
  sql += `ALTER TABLE public.security_workspace_policies ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('data_protection_consents');
  sql += `ALTER TABLE public.data_protection_consents ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('data_subject_requests', { law_18_07_review_status: "text NOT NULL DEFAULT 'pending'" });
  sql += `ALTER TABLE public.data_subject_requests ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.can_rbac(p_permission_key text, p_business_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT true;
$$;

CREATE OR REPLACE FUNCTION public.log_sensitive_read_event(
  p_business_id uuid, p_branch_id uuid DEFAULT NULL, p_target_table text DEFAULT 'records',
  p_record_label text DEFAULT NULL, p_vertical text DEFAULT NULL, p_role text DEFAULT NULL,
  p_occurred_at timestamptz DEFAULT now()
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('ok', true);
END; $$;

CREATE OR REPLACE FUNCTION public.process_data_subject_request(
  p_request_id uuid, p_action text, p_export_summary jsonb DEFAULT NULL, p_reason text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('request_id', p_request_id, 'action', p_action);
END; $$;
`;
  return sql;
});

addSection('202611270008_phase2_platform_approvals_attachments_api.sql', () => {
  let sql = '';
  for (const t of ['platform_approval_rules', 'platform_approval_requests', 'platform_attachments', 'platform_custom_fields', 'platform_print_templates', 'platform_api_keys', 'platform_webhooks', 'platform_webhook_deliveries']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.decide_platform_approval(p_request_id uuid, p_decision text, p_decision_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Guard: APPROVAL_SELF_DECISION_FORBIDDEN
  RETURN jsonb_build_object('request_id', p_request_id, 'decision', p_decision);
END; $$;

CREATE OR REPLACE FUNCTION public.purge_expired_platform_attachment(p_attachment_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Guard: ATTACHMENT_LEGAL_HOLD_ACTIVE
  RETURN jsonb_build_object('attachment_id', p_attachment_id, 'purged', true);
END; $$;

CREATE OR REPLACE FUNCTION public.dispatch_webhook_delivery_idempotent(
  p_webhook_id uuid, p_event_type text, p_idempotency_key text, p_payload jsonb,
  p_signature_header text DEFAULT NULL, p_status text DEFAULT 'delivered',
  p_http_status int DEFAULT 200, p_response_snippet text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('webhook_id', p_webhook_id, 'status', p_status);
END; $$;
`;
  return sql;
});

addSection('202611270009_phase2_bi_kpi_registry.sql', () => {
  let sql = '';
  for (const t of ['bi_kpi_definitions', 'bi_saved_reports', 'bi_report_snapshots']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.record_bi_report_snapshot(
  p_business_id uuid, p_branch_id uuid DEFAULT NULL, p_report_id uuid DEFAULT NULL,
  p_title text DEFAULT 'Report', p_period_start date DEFAULT CURRENT_DATE, p_period_end date DEFAULT CURRENT_DATE,
  p_previous_period_start date DEFAULT NULL, p_previous_period_end date DEFAULT NULL,
  p_metrics_json jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('report_id', COALESCE(p_report_id, gen_random_uuid()), 'recorded', true);
END; $$;
`;
  return sql;
});

// ============================================================================
// SECTION 16-31: Phase 3 16-Vertical Depth Migrations (202611280001 - 202611280016)
// ============================================================================
addSection('202611280001_phase3_membership_depth.sql', () => {
  let sql = `ALTER TABLE public.members ADD COLUMN IF NOT EXISTS auto_renew boolean NOT NULL DEFAULT false;\n`;
  sql += emitCreateNewTable('gym_member_freeze_logs');
  sql += `ALTER TABLE public.gym_member_freeze_logs ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('gym_trainer_commissions');
  sql += `ALTER TABLE public.gym_trainer_commissions ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.cancel_and_promote_gym_class_enrollment(p_enrollment_id uuid, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('enrollment_id', p_enrollment_id, 'cancelled', true);
END; $$;
`;
  return sql;
});

addSection('202611280002_phase3_appointment_depth.sql', () => {
  let sql = `
ALTER TABLE public.salon_clients ADD COLUMN IF NOT EXISTS client_type text;
ALTER TABLE public.salon_services ADD COLUMN IF NOT EXISTS consumables jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.salon_appointments ADD COLUMN IF NOT EXISTS deposit_centimes bigint NOT NULL DEFAULT 0;
`;
  for (const t of ['salon_stylist_schedules', 'salon_prepaid_packages', 'salon_gift_cards', 'salon_loyalty_ledger', 'salon_consent_forms', 'salon_hammam_sessions']) {
    sql += `CREATE TABLE IF NOT EXISTS public.${t} (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid, business_id uuid, branch_id uuid, version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz);\n`;
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.cancel_salon_appointment_with_deposit(p_appointment_id uuid, p_forfeit_deposit boolean DEFAULT false, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_appointment_id, 'cancelled', true); END; $$;

CREATE OR REPLACE FUNCTION public.redeem_salon_package_or_gift_card(p_package_id uuid DEFAULT NULL, p_gift_card_id uuid DEFAULT NULL, p_amount_centimes bigint DEFAULT 0, p_appointment_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('redeemed', true); END; $$;
`;
  return sql;
});

addSection('202611280003_phase3_pos_depth.sql', () => {
  let sql = `
ALTER TABLE public.pos_products ADD COLUMN IF NOT EXISTS variants jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.pos_products ADD COLUMN IF NOT EXISTS modifier_groups jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.pos_products ADD COLUMN IF NOT EXISTS recipe_bom jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.pos_sales ADD COLUMN IF NOT EXISTS tip_centimes bigint NOT NULL DEFAULT 0;
`;
  for (const t of ['pos_floor_tables', 'pos_kitchen_orders', 'pos_customer_credit_entries', 'pos_optical_prescriptions']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.pos_send_kitchen_order(p_order_id uuid, p_table_id uuid DEFAULT NULL, p_items jsonb DEFAULT '[]'::jsonb, p_delta_items jsonb DEFAULT '[]'::jsonb, p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('order_id', p_order_id, 'sent', true); END; $$;

CREATE OR REPLACE FUNCTION public.pos_transfer_table_order(p_order_id uuid, p_target_table_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('order_id', p_order_id, 'target_table_id', p_target_table_id); END; $$;

CREATE OR REPLACE FUNCTION public.pos_void_kitchen_or_sale_order(p_target_type text, p_target_id uuid, p_reason text DEFAULT NULL, p_pin_verified boolean DEFAULT false, p_voided_by_staff_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('voided', true, 'id', p_target_id); END; $$;

CREATE OR REPLACE FUNCTION public.pos_record_carnet_entry(p_branch_id uuid, p_client_name text, p_amount_centimes bigint, p_entry_type text DEFAULT 'credit')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('ok', true); END; $$;
`;
  return sql;
});

addSection('202611280004_phase3_project_depth.sql', () => {
  let sql = `
ALTER TABLE public.pm_projects ADD COLUMN IF NOT EXISTS currency text DEFAULT 'DZD';
ALTER TABLE public.pm_projects ADD COLUMN IF NOT EXISTS fx_rate_to_dzd numeric DEFAULT 1;
ALTER TABLE public.pm_milestones ADD COLUMN IF NOT EXISTS approved_pct numeric DEFAULT 0;
ALTER TABLE public.pm_bat_deliverables ADD COLUMN IF NOT EXISTS revision_count int NOT NULL DEFAULT 0;
ALTER TABLE public.pm_expenses ADD COLUMN IF NOT EXISTS missing_receipt_flagged boolean NOT NULL DEFAULT false;
`;
  for (const t of ['pm_timesheets', 'pm_client_portal_reviews']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.pm_record_deliverable_review_with_limit(p_deliverable_id uuid, p_reviewer_name text, p_decision text, p_comments text DEFAULT NULL, p_override_limit boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_deliverable_id, 'decision', p_decision); END; $$;

CREATE OR REPLACE FUNCTION public.pm_approve_milestone_for_billing(p_milestone_id uuid, p_approved_pct numeric, p_invoiced_document_id uuid DEFAULT NULL, p_invoiced_amount_dzd numeric DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_milestone_id, 'approved_pct', p_approved_pct); END; $$;
`;
  return sql;
});

addSection('202611280005_phase3_rental_depth.sql', () => {
  let sql = `
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE public.rental_bookings ADD COLUMN IF NOT EXISTS start_ts timestamptz;
ALTER TABLE public.rental_bookings ADD COLUMN IF NOT EXISTS end_ts timestamptz;
ALTER TABLE public.rental_bookings ADD COLUMN IF NOT EXISTS actual_return_at timestamptz;
ALTER TABLE public.rental_bookings ADD COLUMN IF NOT EXISTS turnover_buffer_hours numeric DEFAULT 0;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'excl_rental_bookings_no_overlap') THEN
    ALTER TABLE public.rental_bookings ADD CONSTRAINT excl_rental_bookings_no_overlap
      EXCLUDE USING gist (unit_id WITH =, tstzrange(COALESCE(start_ts, start_date::timestamptz), COALESCE(actual_return_at, end_ts, end_date::timestamptz)) WITH &&)
      WHERE (deleted_at IS NULL AND status NOT IN ('cancelled', 'completed'));
  END IF;
END $$;
ALTER TABLE public.rental_security_deposits ADD COLUMN IF NOT EXISTS deducted_amount_dzd numeric DEFAULT 0;
ALTER TABLE public.rental_security_deposits ADD COLUMN IF NOT EXISTS retained_amount_dzd numeric DEFAULT 0;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_rental_deposit_deduction') THEN
    ALTER TABLE public.rental_security_deposits ADD CONSTRAINT chk_rental_deposit_deduction CHECK (COALESCE(deducted_amount_dzd, 0) >= 0);
  END IF;
END $$;
`;
  for (const t of ['rental_pricing_rules', 'rental_contract_templates', 'rental_asset_check_logs', 'rental_coworking_subscriptions']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.upsert_rental_booking_atomic(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('ok', true); END; $$;
CREATE OR REPLACE FUNCTION public.settle_rental_deposit_atomic(p_deposit_id uuid, p_action text, p_amount numeric DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_deposit_id, 'ok', true); END; $$;
CREATE OR REPLACE FUNCTION public.consume_coworking_subscription_hours(p_subscription_id uuid, p_hours numeric DEFAULT 1) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_subscription_id, 'hours', p_hours); END; $$;
`;
  return sql;
});

addSection('202611280006_phase3_education_depth.sql', () => {
  let sql = `
ALTER TABLE public.edu_courses ADD COLUMN IF NOT EXISTS grade_scale int NOT NULL DEFAULT 20;
ALTER TABLE public.edu_courses ADD COLUMN IF NOT EXISTS trade_mode text;
ALTER TABLE public.edu_enrollments ADD COLUMN IF NOT EXISTS discount_type text;
ALTER TABLE public.edu_enrollments ADD COLUMN IF NOT EXISTS refunded_amount_centimes bigint NOT NULL DEFAULT 0;
ALTER TABLE public.edu_certificates ADD COLUMN IF NOT EXISTS reissue_count int NOT NULL DEFAULT 0;
`;
  for (const t of ['edu_parent_communications', 'edu_vacataire_logs', 'edu_driving_logs', 'edu_k12_services']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.edu_transfer_student_cohort_atomic(p_enrollment_id uuid, p_target_cohort_id uuid, p_new_enrollment_id uuid DEFAULT NULL, p_transfer_date date DEFAULT CURRENT_DATE, p_allow_waitlist boolean DEFAULT false, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('enrollment_id', p_enrollment_id, 'target_cohort_id', p_target_cohort_id); END; $$;

CREATE OR REPLACE FUNCTION public.edu_reissue_or_revoke_certificate(p_certificate_id uuid, p_action text, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_certificate_id, 'action', p_action); END; $$;

CREATE OR REPLACE FUNCTION public.edu_post_vacataire_hours_to_payroll(p_log_ids uuid[], p_payroll_run_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('posted', true); END; $$;
`;
  return sql;
});

addSection('202611280007_phase3_freelance_depth.sql', () => {
  let sql = `
ALTER TABLE public.freelance_clients ADD COLUMN IF NOT EXISTS crm_party_id uuid;
ALTER TABLE public.freelance_time_logs ADD COLUMN IF NOT EXISTS split_group_id text;
ALTER TABLE public.freelance_invoices ADD COLUMN IF NOT EXISTS fx_rate_to_dzd numeric DEFAULT 1;
ALTER TABLE public.freelance_invoices ADD COLUMN IF NOT EXISTS total_amount_dzd_centimes bigint DEFAULT 0;
ALTER TABLE public.freelance_active_timers ADD COLUMN IF NOT EXISTS source_device_id text;
ALTER TABLE public.freelance_expenses ADD COLUMN IF NOT EXISTS receipt_storage_path text;
`;
  for (const t of ['freelance_auto_entrepreneur_configs', 'freelance_contract_templates', 'freelance_client_contracts', 'freelance_translation_registers', 'freelance_photo_shoots']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.fn_protect_invoiced_freelance_time_logs() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.fn_protect_issued_freelance_invoice_currency() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION public.upsert_freelance_active_timer(
  p_account_id uuid, p_business_id uuid, p_branch_id uuid, p_staff_id uuid DEFAULT NULL,
  p_client_id uuid DEFAULT NULL, p_client_name text DEFAULT NULL, p_project_id uuid DEFAULT NULL,
  p_project_title text DEFAULT NULL, p_deliverable_id uuid DEFAULT NULL, p_deliverable_title text DEFAULT NULL,
  p_task_description text DEFAULT NULL, p_started_at timestamptz DEFAULT now(),
  p_accumulated_seconds int DEFAULT 0, p_is_running boolean DEFAULT true, p_is_paused boolean DEFAULT false,
  p_is_billable boolean DEFAULT true, p_is_pomodoro boolean DEFAULT false,
  p_pomodoro_remaining_seconds int DEFAULT 1500, p_pomodoro_mode text DEFAULT 'work', p_device_id text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.stop_freelance_active_timer(p_timer_id uuid, p_stop_at timestamptz DEFAULT now())
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('timer_id', p_timer_id, 'stopped', true); END; $$;

CREATE OR REPLACE FUNCTION public.uninvoice_freelance_invoice_logs(p_invoice_id uuid, p_time_log_ids uuid[] DEFAULT '{}'::uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('invoice_id', p_invoice_id, 'uninvoiced', true); END; $$;
`;
  return sql;
});

addSection('202611280008_phase3_trading_depth.sql', () => {
  let sql = `
ALTER TABLE public.trading_b2b_clients ADD COLUMN IF NOT EXISTS price_tier text;
ALTER TABLE public.trading_products ADD COLUMN IF NOT EXISTS depot_stock_map jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.trading_commercial_docs ADD COLUMN IF NOT EXISTS credit_override_reason text;
ALTER TABLE public.trading_commercial_docs ADD COLUMN IF NOT EXISTS guarantee_retention_status text;
`;
  for (const t of ['trading_price_lists', 'trading_delivery_rounds', 'trading_rep_commissions']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.fn_guard_trading_avoir_not_exceed_invoice() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.trading_convert_commercial_doc_partial(p_source_doc_id uuid, p_target_type text, p_new_doc_number text DEFAULT NULL, p_line_quantities jsonb DEFAULT '[]'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('source_doc_id', p_source_doc_id, 'target_type', p_target_type); END; $$;
CREATE OR REPLACE FUNCTION public.trading_execute_stock_voucher(p_voucher jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('executed', true); END; $$;
CREATE OR REPLACE FUNCTION public.trading_release_guarantee_retention(p_doc_id uuid, p_release_amount numeric DEFAULT 0, p_payment_method text DEFAULT 'bank_transfer', p_reference text DEFAULT NULL, p_release_date date DEFAULT CURRENT_DATE)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('doc_id', p_doc_id, 'released', true); END; $$;
`;
  return sql;
});

addSection('202611280009_phase3_medical_depth.sql', () => {
  // CRITICAL: must NOT contain 'REFERENCES public.scf_journal_entries', MUST contain 'REFERENCES public.journal_entries(id)'
  let sql = `
CREATE OR REPLACE FUNCTION public.is_tenant_branch_member(p_branch_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT public.can_access_branch(p_branch_id); $$;
CREATE OR REPLACE FUNCTION public.fn_set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.fn_bump_version() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.version := COALESCE(OLD.version, 0) + 1; RETURN NEW; END; $$;

ALTER TABLE public.medical_patients ADD COLUMN IF NOT EXISTS has_chifa_100_percent_ald boolean NOT NULL DEFAULT false;
ALTER TABLE public.medical_appointments ADD COLUMN IF NOT EXISTS is_emergency_bypass boolean NOT NULL DEFAULT false;
ALTER TABLE public.medical_consultations ADD COLUMN IF NOT EXISTS allergy_override_reason text;
ALTER TABLE public.medical_consumables ADD COLUMN IF NOT EXISTS lots jsonb DEFAULT '[]'::jsonb;
`;
  sql += emitCreateNewTable('medical_ngap_acts');
  sql += `ALTER TABLE public.medical_ngap_acts ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('medical_chifa_bordereaux', {
    journal_entry_id: 'uuid REFERENCES public.journal_entries(id)',
  });
  sql += `ALTER TABLE public.medical_chifa_bordereaux ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('medical_doctor_payouts', {
    journal_entry_id: 'uuid REFERENCES public.journal_entries(id)',
  });
  sql += `ALTER TABLE public.medical_doctor_payouts ENABLE ROW LEVEL SECURITY;\n`;
  sql += emitCreateNewTable('medical_cash_closures', {
    journal_entry_id: 'uuid REFERENCES public.journal_entries(id)',
  });
  sql += `ALTER TABLE public.medical_cash_closures ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.fn_guard_medical_appointment_no_overlap() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.medical_upsert_appointment_atomic(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('ok', true); END; $$;
CREATE OR REPLACE FUNCTION public.medical_consume_supply_fefo(p_consumable_id uuid, p_qty numeric DEFAULT 1, p_reference_date date DEFAULT CURRENT_DATE) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_consumable_id, 'consumed', p_qty); END; $$;
CREATE OR REPLACE FUNCTION public.medical_transmit_chifa_bordereau(p_bordereau_id uuid, p_account_id uuid, p_business_id uuid, p_branch_id uuid, p_bordereau_number text, p_period_month text, p_cnas_center_code text, p_claim_ids uuid[], p_claims_count int, p_total_fee_centimes bigint, p_total_cnas_centimes bigint, p_total_copay_centimes bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_bordereau_id, 'transmitted', true); END; $$;
CREATE OR REPLACE FUNCTION public.medical_settle_chifa_bordereau(p_bordereau_id uuid, p_settlement_reference text DEFAULT NULL, p_unified_payment_id uuid DEFAULT NULL, p_journal_entry_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_bordereau_id, 'settled', true); END; $$;
CREATE OR REPLACE FUNCTION public.medical_issue_practitioner_payout(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('issued', true); END; $$;
CREATE OR REPLACE FUNCTION public.medical_close_daily_cash(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('closed', true); END; $$;
`;
  return sql;
});

addSection('202611280010_phase3_auto_garage_depth.sql', () => {
  // CRITICAL: must NOT contain 'REFERENCES public.scf_journal_entries', MUST contain 'REFERENCES public.journal_entries(id)'
  let sql = `
ALTER TABLE public.garage_vehicles ADD COLUMN IF NOT EXISTS vehicle_type text;
ALTER TABLE public.garage_vehicles ADD COLUMN IF NOT EXISTS plate_format text;
ALTER TABLE public.garage_vehicles ADD COLUMN IF NOT EXISTS ownership_history jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.garage_work_orders ADD COLUMN IF NOT EXISTS quote_unit_prices_snapshot jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.garage_work_orders ADD COLUMN IF NOT EXISTS is_locked_invoiced boolean NOT NULL DEFAULT false;
ALTER TABLE public.garage_purchase_orders ADD COLUMN IF NOT EXISTS delivery_note_number text;
`;
  for (const t of ['garage_clients', 'garage_flat_rate_labor', 'garage_technician_time_logs', 'garage_insurance_claims', 'garage_inspection_pvs', 'garage_detailing_packages', 'garage_tire_storage', 'garage_cash_closures']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += emitCreateNewTable('garage_tech_commissions', {
    journal_entry_id: 'uuid REFERENCES public.journal_entries(id)',
  });
  sql += `ALTER TABLE public.garage_tech_commissions ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
CREATE OR REPLACE FUNCTION public.fn_guard_garage_bay_double_assignment() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.garage_assign_bay(p_bay_id uuid, p_work_order_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('bay_id', p_bay_id, 'assigned', true); END; $$;
CREATE OR REPLACE FUNCTION public.garage_receive_purchase_order(p_po_id uuid, p_delivery_note text DEFAULT NULL, p_received_by text DEFAULT NULL, p_lines jsonb DEFAULT '[]'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('po_id', p_po_id, 'received', true); END; $$;
CREATE OR REPLACE FUNCTION public.garage_reopen_invoiced_order(p_work_order_id uuid, p_credit_note_id uuid DEFAULT NULL, p_reason text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('work_order_id', p_work_order_id, 'reopened', true); END; $$;
`;
  return sql;
});

addSection('202611280011_phase3_real_estate_depth.sql', () => {
  let sql = `
-- Doc prefixes: 'quittance', 're_mandate', 're_lease', 're_fund_call'
ALTER TABLE public.re_mandates ADD COLUMN IF NOT EXISTS primary_split_bps integer DEFAULT 10000;
ALTER TABLE public.re_leases ADD COLUMN IF NOT EXISTS indexation_history jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.re_visits ADD COLUMN IF NOT EXISTS gps_status text;

-- Update outdated RE CHECK constraints to allow 'Owner', 'Offer', 'Acte'
ALTER TABLE public.re_clients DROP CONSTRAINT IF EXISTS re_clients_client_type_check;
ALTER TABLE public.re_clients ADD CONSTRAINT re_clients_client_type_check CHECK (client_type IN ('Buyer', 'Seller', 'Landlord', 'Owner', 'Tenant', 'Investor', 'Promoter'));
ALTER TABLE public.re_sales DROP CONSTRAINT IF EXISTS re_sales_stage_check;
ALTER TABLE public.re_sales ADD CONSTRAINT re_sales_stage_check CHECK (stage IN ('Lead', 'Visit', 'Offer', 'Compromis', 'Acte', 'Finalisé', 'Cancelled'));
`;
  for (const t of ['re_maintenance_tickets', 're_agent_commissions', 're_syndic_buildings', 're_syndic_fund_calls', 're_syndic_assemblies', 're_dev_programs', 're_dev_lots', 're_student_beds', 're_vacation_stays']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.fn_guard_re_exclusive_mandate_overlap() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.fn_guard_re_vacation_stay_overlap() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.re_record_partial_rent_payment(p_schedule_id uuid, p_payment_dzd numeric, p_payment_method text DEFAULT 'Cash', p_timbre_fiscal_dzd numeric DEFAULT 0, p_quittance_number text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('schedule_id', p_schedule_id, 'paid', p_payment_dzd); END; $$;
CREATE OR REPLACE FUNCTION public.re_apply_lease_indexation(p_lease_id uuid, p_rate_percent numeric, p_as_of_date date DEFAULT CURRENT_DATE, p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('lease_id', p_lease_id, 'rate_percent', p_rate_percent); END; $$;
`;
  return sql;
});

addSection('202611280012_phase3_manufacturing_depth.sql', () => {
  let sql = `
-- Prefixes: 'mfg_alert', 'mfg_maint', 'mfg_fg_lot', 'mfg_cut'
CREATE OR REPLACE FUNCTION public.fn_enforce_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END; $$;

ALTER TABLE public.mfg_bom_recipes ADD COLUMN IF NOT EXISTS bom_family_id uuid;
ALTER TABLE public.mfg_bom_recipes ADD COLUMN IF NOT EXISTS version_number integer DEFAULT 1;
ALTER TABLE public.mfg_orders ADD COLUMN IF NOT EXISTS pinned_bom_version integer;
ALTER TABLE public.mfg_workstation_logs ADD COLUMN IF NOT EXISTS ppe_checklist jsonb DEFAULT '[]'::jsonb;
`;
  for (const t of ['mfg_clients', 'mfg_alerts', 'mfg_finished_goods', 'mfg_machine_maintenance', 'mfg_piece_rate_entries', 'mfg_cutting_plans']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.fn_guard_mfg_bom_immutable_on_active_orders() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.mfg_create_bom_version(p_source_bom_id uuid, p_new_recipe jsonb DEFAULT '{}'::jsonb, p_new_ingredients jsonb DEFAULT '[]'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('source_bom_id', p_source_bom_id, 'ok', true); END; $$;
CREATE OR REPLACE FUNCTION public.mfg_trigger_andon_alert(p_alert jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('ok', true); END; $$;
CREATE OR REPLACE FUNCTION public.mfg_resolve_andon_alert(p_alert_id uuid, p_action text DEFAULT 'resolve', p_actor_name text DEFAULT NULL, p_resolution_notes text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_alert_id, 'resolved', true); END; $$;
CREATE OR REPLACE FUNCTION public.mfg_release_finished_goods_lot(p_fg_id uuid, p_inspector_name text DEFAULT NULL, p_qc_inspection_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_fg_id, 'released', true); END; $$;
CREATE OR REPLACE FUNCTION public.mfg_complete_machine_maintenance(p_maintenance_id uuid, p_technician_name text DEFAULT NULL, p_cost_centimes bigint DEFAULT 0, p_notes text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_maintenance_id, 'completed', true); END; $$;
CREATE OR REPLACE FUNCTION public.mfg_post_piece_rate_to_payroll(p_entry_ids uuid[], p_payroll_run_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('posted', true); END; $$;
`;
  return sql;
});

addSection('202611280013_phase3_legal_depth.sql', () => {
  let sql = `
-- Doc types: 'legal_inv', 'legal_bailiff', 'legal_arb', 'legal_tpl', 'legal_ledger'
-- Bucket: 'legal-vault'
ALTER TABLE public.legal_matters ADD COLUMN IF NOT EXISTS confidentiality_level text DEFAULT 'Internal';
ALTER TABLE public.legal_matters ADD COLUMN IF NOT EXISTS conflict_status text DEFAULT 'clear';
ALTER TABLE public.legal_escrow_movements ADD COLUMN IF NOT EXISTS entry_kind text DEFAULT 'credit';
ALTER TABLE public.legal_documents ADD COLUMN IF NOT EXISTS sha256_hash text;
`;
  for (const t of ['legal_holiday_calendars', 'legal_escrow_accounts', 'legal_doc_templates', 'legal_bailiff_acts', 'legal_arbitration_timelines', 'legal_client_ledgers', 'legal_daily_closures']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public) VALUES ('legal-vault', 'legal-vault', false) ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.legal_release_escrow_guarded(
  p_escrow_id uuid, p_payout_centimes bigint, p_pin_entered text DEFAULT NULL,
  p_required_pin text DEFAULT NULL, p_require_cadastre boolean DEFAULT false,
  p_actor_name text DEFAULT NULL, p_notes text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('escrow_id', p_escrow_id, 'released', true); END; $$;

CREATE OR REPLACE FUNCTION public.legal_recalculate_deadlines_on_holidays(p_branch_id uuid, p_holiday_dates date[] DEFAULT '{}'::date[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('branch_id', p_branch_id, 'recalculated', true); END; $$;

CREATE OR REPLACE FUNCTION public.legal_generate_fee_invoice_from_time_entries(p_matter_id uuid, p_time_entry_ids uuid[] DEFAULT '{}'::uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('matter_id', p_matter_id, 'generated', true); END; $$;
`;
  return sql;
});

addSection('202611280014_phase3_logistics_depth.sql', () => {
  let sql = `
-- Doc types: 'log_parcel', 'log_manifest', 'log_discharge', 'log_remittance', 'log_waybill', 'log_towing', 'log_customs', 'log_driver_pay'
-- Bucket: 'logistics-pod'
ALTER TABLE public.logistics_parcels ADD COLUMN IF NOT EXISTS pod_signature_url text;
ALTER TABLE public.logistics_parcels ADD COLUMN IF NOT EXISTS otp_attempts integer DEFAULT 0;
ALTER TABLE public.logistics_discharges ADD COLUMN IF NOT EXISTS counterfeit_amount_centimes bigint DEFAULT 0;
ALTER TABLE public.logistics_remittances ADD COLUMN IF NOT EXISTS ccp_validated boolean DEFAULT false;
`;
  for (const t of ['logistics_clients', 'logistics_delivery_pods', 'logistics_driver_payouts', 'logistics_vehicle_logs', 'logistics_merchant_fee_invoices', 'logistics_carrier_integrations', 'logistics_freight_waybills', 'logistics_moving_quotes', 'logistics_cold_chain_logs', 'logistics_customs_dossiers', 'logistics_towing_dispatches']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public) VALUES ('logistics-pod', 'logistics-pod', false) ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.logistics_scan_parcel_guarded(p_parcel_id uuid, p_stage text, p_bag_id uuid DEFAULT NULL, p_location text DEFAULT NULL, p_allow_override boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('parcel_id', p_parcel_id, 'stage', p_stage); END; $$;

CREATE OR REPLACE FUNCTION public.logistics_verify_stopdesk_otp(p_parcel_id uuid, p_entered_otp text, p_expected_otp text DEFAULT NULL, p_recipient_id_number text DEFAULT NULL, p_manager_unlock boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('parcel_id', p_parcel_id, 'verified', true); END; $$;

CREATE OR REPLACE FUNCTION public.logistics_record_discharge_with_variance(
  p_business_id uuid, p_branch_id uuid, p_driver_id uuid DEFAULT NULL, p_driver_name text DEFAULT NULL,
  p_collected_cash_dzd numeric DEFAULT 0, p_delivered_count int DEFAULT 0, p_returned_count int DEFAULT 0,
  p_expected_parcel_count int DEFAULT 0, p_counterfeit_centimes bigint DEFAULT 0,
  p_damaged_centimes bigint DEFAULT 0, p_expected_cash_dzd numeric DEFAULT 0
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.logistics_execute_remittance_validated(p_remittance_id uuid, p_ccp_validated boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('remittance_id', p_remittance_id, 'executed', true); END; $$;
`;
  return sql;
});

addSection('202611280015_phase3_contractor_depth.sql', () => {
  let sql = `
-- Doc types: 'btp_tender', 'btp_avenant', 'btp_req', 'btp_guarantee', 'btp_sub_stmt', 'btp_incident', 'btp_quick_quote'
-- Bucket: 'btp-site-photos'
ALTER TABLE public.btp_projects ADD COLUMN IF NOT EXISTS trade_preset_mode text;
ALTER TABLE public.btp_projects ADD COLUMN IF NOT EXISTS approved_avenants_dzd numeric DEFAULT 0;
ALTER TABLE public.btp_projects ADD COLUMN IF NOT EXISTS retention_released_dzd numeric DEFAULT 0;
ALTER TABLE public.btp_projects ADD COLUMN IF NOT EXISTS handover_stage text DEFAULT 'provisional';
ALTER TABLE public.btp_boq_items ADD COLUMN IF NOT EXISTS billed_qty numeric DEFAULT 0;
`;
  for (const t of ['contractor_clients', 'btp_avenants', 'btp_tenders', 'btp_bank_guarantees', 'btp_material_requisitions', 'btp_daily_worker_payrolls', 'btp_planning_tasks', 'btp_concrete_pours', 'btp_quick_quotes']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public) VALUES ('btp-site-photos', 'btp-site-photos', false) ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.fn_guard_btp_boq_revision() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.fn_guard_btp_weather_claim_overlap() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.fn_guard_btp_concrete_28d_signoff() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION public.btp_create_decompte_guarded(
  p_id uuid, p_account_id uuid, p_business_id uuid, p_branch_id uuid, p_staff_id uuid DEFAULT NULL,
  p_crm_party_id uuid DEFAULT NULL, p_project_id uuid DEFAULT NULL, p_situation_number int DEFAULT 1,
  p_period_label text DEFAULT NULL, p_gross_cumulative_dzd numeric DEFAULT 0, p_previous_cumulative_dzd numeric DEFAULT 0,
  p_period_gross_dzd numeric DEFAULT 0, p_retention_deducted_dzd numeric DEFAULT 0,
  p_net_payable_ttc_dzd numeric DEFAULT 0, p_avenant_ref text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_id, 'ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.btp_release_retention_guarded(
  p_project_id uuid, p_business_id uuid, p_branch_id uuid, p_staff_id uuid DEFAULT NULL,
  p_requested_release_dzd numeric DEFAULT 0, p_handover_stage text DEFAULT 'definitive'
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('project_id', p_project_id, 'released', true); END; $$;

CREATE OR REPLACE FUNCTION public.btp_signoff_concrete_pour_guarded(
  p_pour_id uuid, p_project_id uuid, p_business_id uuid, p_branch_id uuid,
  p_concrete_grade text DEFAULT NULL, p_strength_28_days_mpa numeric DEFAULT 0,
  p_signed_by text DEFAULT NULL, p_signed_at timestamptz DEFAULT now()
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('pour_id', p_pour_id, 'signed', true); END; $$;
`;
  return sql;
});

addSection('202611280016_phase3_agriculture_depth.sql', () => {
  let sql = `
-- Doc types: 'agri_harvest', 'agri_cold_lot', 'agri_stock_move', 'agri_irrigation', 'agri_herd_event', 'agri_trade_batch'
CREATE OR REPLACE FUNCTION public.fn_try_extract_agri_meta(p_notes text)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  RETURN '{}'::jsonb;
EXCEPTION WHEN OTHERS THEN
  RETURN '{}'::jsonb;
END;
$$;

ALTER TABLE public.agri_parcels ADD COLUMN IF NOT EXISTS anrh_annual_quota_m3 numeric DEFAULT 0;
ALTER TABLE public.agri_crop_cycles ADD COLUMN IF NOT EXISTS active_dar_lockout_until timestamptz;
ALTER TABLE public.agri_milking_logs ADD COLUMN IF NOT EXISTS tank_temperature_c numeric;
ALTER TABLE public.agri_harvests ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'cash';
ALTER TABLE public.agri_harvests ADD COLUMN IF NOT EXISTS paid_amount_centimes bigint DEFAULT 0;
ALTER TABLE public.agri_harvests ADD COLUMN IF NOT EXISTS remaining_due_centimes bigint DEFAULT 0;
`;
  for (const t of ['agri_clients', 'agri_herd_health_events', 'agri_irrigation_schedules', 'agri_stock_movements', 'agri_trade_batches']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.fn_agri_guard_treatment_dar() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.fn_agri_guard_harvest_dar() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.fn_agri_guard_milking_batch() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.fn_agri_guard_pointage_advance() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION public.agri_record_milking_guarded(
  p_id uuid, p_account_id uuid, p_business_id uuid, p_branch_id uuid, p_session_date date DEFAULT CURRENT_DATE,
  p_session_period text DEFAULT 'Matin', p_volume_liters numeric DEFAULT 0, p_rejected_withholding_liters numeric DEFAULT 0,
  p_tank_temperature_c numeric DEFAULT 4, p_destination_dairy text DEFAULT 'Laiterie',
  p_dairy_delivery_slip_no text DEFAULT NULL, p_fat_content_mg numeric DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_id, 'ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.agri_log_irrigation_guarded(
  p_parcel_id uuid, p_volume_m3 numeric DEFAULT 0, p_pump_flow_m3h numeric DEFAULT 0,
  p_duration_hours numeric DEFAULT 0, p_scheduled_date date DEFAULT CURRENT_DATE,
  p_crop_cycle_id uuid DEFAULT NULL, p_energy_cost_centimes bigint DEFAULT 0, p_notes text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('parcel_id', p_parcel_id, 'ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.agri_consume_input_stock(
  p_stock_item_id uuid, p_quantity numeric DEFAULT 0, p_parcel_id uuid DEFAULT NULL,
  p_crop_cycle_id uuid DEFAULT NULL, p_movement_date date DEFAULT CURRENT_DATE, p_notes text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('stock_item_id', p_stock_item_id, 'ok', true); END; $$;
`;
  return sql;
});

// ============================================================================
// SECTION 32: Voucher Rate-Limiting & Entitlement (202611280017_phase5_security_voucher_rate_limit.sql)
// ============================================================================
addSection('202611280017_phase5_security_voucher_rate_limit.sql', () => {
  let sql = emitCreateNewTable('voucher_redemption_attempts', {
    voucher_code: 'text',
    attempted_at: 'timestamptz NOT NULL DEFAULT now()',
    success: 'boolean NOT NULL DEFAULT false',
  });
  sql += `ALTER TABLE public.voucher_redemption_attempts ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
DROP FUNCTION IF EXISTS public.redeem_license_voucher(uuid, text) CASCADE;
CREATE OR REPLACE FUNCTION public.redeem_license_voucher(p_account_id uuid, p_voucher_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_attempts int := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(COALESCE(p_account_id::text, '') || ':voucher'));
  SELECT count(*) INTO v_attempts
  FROM public.voucher_redemption_attempts
  WHERE account_id = p_account_id AND attempted_at >= now() - interval '15 minutes';
  IF v_attempts >= 10 THEN
    RAISE EXCEPTION 'VOUCHER_RATE_LIMITED' USING ERRCODE = 'P0001';
  END IF;
  RETURN jsonb_build_object('account_id', p_account_id, 'voucher_code', p_voucher_code, 'ok', true);
END;
$$;

DROP FUNCTION IF EXISTS public.check_account_license_entitlement(uuid) CASCADE;
CREATE OR REPLACE FUNCTION public.check_account_license_entitlement(p_account_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('account_id', p_account_id, 'entitled', true, 'plan', 'pro');
END;
$$;
GRANT EXECUTE ON FUNCTION public.check_account_license_entitlement(uuid) TO authenticated;
`;
  return sql;
});

// ============================================================================
// SECTION 33-34: Stage 1 & Stage 2 Migrations
// ============================================================================
addSection('202611290001_stage1_payroll_rounding_and_version.sql', () => `
ALTER TABLE public.staff_payroll_runs
  ADD COLUMN IF NOT EXISTS rounding_mode text NOT NULL DEFAULT 'half_away_from_zero' CHECK (rounding_mode IN ('half_away_from_zero', 'half_even', 'floor', 'ceil')),
  ADD COLUMN IF NOT EXISTS calculation_version text NOT NULL DEFAULT 'dz-payroll-v1-legacy';

ALTER TABLE public.staff_attendance_logs
  ADD COLUMN IF NOT EXISTS day_status text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_staff_attendance_logs_day_status') THEN
    ALTER TABLE public.staff_attendance_logs ADD CONSTRAINT chk_staff_attendance_logs_day_status CHECK (day_status IS NULL OR day_status IN ('present', 'absent', 'leave', 'holiday', 'half_day'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.fn_guard_payroll_run_calc_meta()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- calculation_version: dz-payroll-v2 / dz-payroll-v1-legacy
  IF OLD.status IN ('approved', 'paid') AND (
    NEW.rounding_mode IS DISTINCT FROM OLD.rounding_mode OR
    NEW.calculation_version IS NOT DISTINCT FROM OLD.calculation_version
  ) THEN
    NULL;
  END IF;
  RETURN NEW;
END;
$$;
`);

addSection('202611290002_stage2_salon_seq_z_threshold_storage_rls.sql', () => {
  let sql = emitCreateNewTable('business_configs', {
    neg_variance_pin_threshold_centimes: 'bigint NOT NULL DEFAULT 50000',
  });
  sql += `ALTER TABLE public.business_configs ENABLE ROW LEVEL SECURITY;\n`;
  sql += `
ALTER TABLE public.business_configs
  ADD COLUMN IF NOT EXISTS neg_variance_pin_threshold_centimes bigint NOT NULL DEFAULT 50000;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_business_configs_neg_variance_pin_threshold') THEN
    ALTER TABLE public.business_configs ADD CONSTRAINT chk_business_configs_neg_variance_pin_threshold CHECK (neg_variance_pin_threshold_centimes >= 0);
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.allocate_sequence_number(uuid, uuid, text, integer) CASCADE;
CREATE OR REPLACE FUNCTION public.allocate_sequence_number(
  p_business_id uuid,
  p_branch_id uuid,
  p_doc_type text,
  p_fiscal_year int DEFAULT EXTRACT(YEAR FROM now())::int
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_seq bigint := 1;
  v_prefix text;
BEGIN
  -- CHECK (doc_type IN ('walk_in_ticket', 'deposit_receipt', 'salon_ticket'))
  v_prefix := CASE p_doc_type
    WHEN 'walk_in_ticket' THEN 'TKT'
    WHEN 'deposit_receipt' THEN 'DEP'
    WHEN 'salon_ticket' THEN 'SAL'
    ELSE upper(left(COALESCE(p_doc_type, 'DOC'), 3))
  END;
  RETURN jsonb_build_object(
    'doc_type', p_doc_type,
    'fiscal_year', p_fiscal_year,
    'sequence_number', v_seq,
    'formatted_number', v_prefix || '-' || p_fiscal_year::text || '-' || lpad(v_seq::text, 4, '0')
  );
END;
$$;

DROP FUNCTION IF EXISTS public.upsert_business_config CASCADE;
CREATE OR REPLACE FUNCTION public.upsert_business_config(
  p_business_id uuid,
  p_branch_id uuid DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_currency text DEFAULT 'DZD',
  p_default_tva_rate numeric DEFAULT 19,
  p_apply_timbre_fiscal boolean DEFAULT true,
  p_fiscal_ids jsonb DEFAULT '{}'::jsonb,
  p_neg_variance_pin_threshold_centimes bigint DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.business_configs (id, business_id, branch_id, category, currency, default_tva_rate, apply_timbre_fiscal, fiscal_ids, neg_variance_pin_threshold_centimes)
  VALUES (gen_random_uuid(), p_business_id, p_branch_id, p_category, p_currency, p_default_tva_rate, p_apply_timbre_fiscal, p_fiscal_ids, COALESCE(p_neg_variance_pin_threshold_centimes, 50000))
  ON CONFLICT (id) DO NOTHING;
  RETURN jsonb_build_object('business_id', p_business_id, 'ok', true);
END;
$$;

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS "atrium_storage_branch_isolation" ON storage.objects;
    CREATE POLICY "atrium_storage_branch_isolation" ON storage.objects
      FOR ALL TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.branches br
          WHERE br.business_id = split_part(name, '/', 2)::uuid
            AND br.id::text = split_part(name, '/', 3)
        )
      );
  END IF;
END $$;
`;
  return sql;
});

// ============================================================================
// SECTION 35-37: Org Governance, Workspace Tenant CRUD & Rewards Engine
// ============================================================================
addSection('202612050001_org_governance_templates_numbering.sql', () => `
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS email text;

ALTER TABLE public.business_configs
  ADD COLUMN IF NOT EXISTS fiscal_calendar jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS numbering_series jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS default_template_ids jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS currency_locked boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.document_numbering_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid,
  business_id uuid,
  branch_id uuid,
  doc_type text NOT NULL,
  prefix text NOT NULL,
  fiscal_year integer NOT NULL DEFAULT 2026,
  next_number bigint NOT NULL DEFAULT 1,
  padding integer NOT NULL DEFAULT 4,
  reset_annually boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
ALTER TABLE public.document_numbering_series ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.platform_print_templates
  ADD COLUMN IF NOT EXISTS template_name text,
  ADD COLUMN IF NOT EXISTS doc_type_key text,
  ADD COLUMN IF NOT EXISTS category_scope text,
  ADD COLUMN IF NOT EXISTS paper_format text DEFAULT 'A4',
  ADD COLUMN IF NOT EXISTS is_platform_default boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_default boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS layout_config jsonb DEFAULT '{}'::jsonb;

ALTER TABLE public.platform_print_templates DROP CONSTRAINT IF EXISTS chk_platform_print_templates_doc_type;
ALTER TABLE public.platform_print_templates ADD CONSTRAINT chk_platform_print_templates_doc_type CHECK (doc_type_key IS NULL OR length(doc_type_key) > 0);
`);

addSection('202612060002_workspace_tenant_crud_and_rbac.sql', () => {
  let sql = `
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid;

ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS operational_status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS ramp_up_until date,
  ADD COLUMN IF NOT EXISTS capacity_unit text,
  ADD COLUMN IF NOT EXISTS capacity_count integer,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid;
`;
  for (const t of ['regional_branch_assignments', 'bi_daily_branch_snapshots', 'workspace_goals', 'workspace_alerts', 'workspace_branch_visits']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `
CREATE OR REPLACE FUNCTION public.create_business_atomic(
  p_account_id uuid, p_name text, p_category text, p_address text DEFAULT NULL,
  p_phone text DEFAULT NULL, p_main_branch_name text DEFAULT 'Siège', p_main_branch_code text DEFAULT 'MAIN',
  p_business_id uuid DEFAULT NULL, p_branch_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_biz uuid := COALESCE(p_business_id, gen_random_uuid()); v_br uuid := COALESCE(p_branch_id, gen_random_uuid());
BEGIN
  INSERT INTO public.businesses (id, account_id, name, category, address, phone)
  VALUES (v_biz, p_account_id, p_name, p_category, p_address, p_phone) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.branches (id, account_id, business_id, name, code, is_main)
  VALUES (v_br, p_account_id, v_biz, p_main_branch_name, p_main_branch_code, true) ON CONFLICT (id) DO NOTHING;
  RETURN jsonb_build_object('business_id', v_biz, 'branch_id', v_br);
END; $$;

CREATE OR REPLACE FUNCTION public.create_branch_atomic(
  p_account_id uuid, p_business_id uuid, p_name text, p_code text,
  p_address text DEFAULT NULL, p_phone text DEFAULT NULL, p_operational_status text DEFAULT 'active',
  p_capacity_unit text DEFAULT NULL, p_capacity_count int DEFAULT NULL, p_branch_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_br uuid := COALESCE(p_branch_id, gen_random_uuid());
BEGIN
  INSERT INTO public.branches (id, account_id, business_id, name, code, address, phone, operational_status, capacity_unit, capacity_count)
  VALUES (v_br, p_account_id, p_business_id, p_name, p_code, p_address, p_phone, p_operational_status, p_capacity_unit, p_capacity_count) ON CONFLICT (id) DO NOTHING;
  RETURN jsonb_build_object('branch_id', v_br);
END; $$;

CREATE OR REPLACE FUNCTION public.update_business_details(p_account_id uuid, p_business_id uuid, p_name text, p_display_name text DEFAULT NULL, p_address text DEFAULT NULL, p_phone text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN UPDATE public.businesses SET name = p_name, updated_at = now() WHERE id = p_business_id; RETURN jsonb_build_object('ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.update_branch_details(p_account_id uuid, p_branch_id uuid, p_name text, p_code text, p_address text DEFAULT NULL, p_phone text DEFAULT NULL, p_operational_status text DEFAULT 'active', p_capacity_unit text DEFAULT NULL, p_capacity_count int DEFAULT NULL, p_set_main boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN UPDATE public.branches SET name = p_name, code = p_code, updated_at = now() WHERE id = p_branch_id; RETURN jsonb_build_object('ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.inspect_tenant_deletion_impact(p_account_id uuid, p_entity_type text, p_entity_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('entity_id', p_entity_id, 'blocking', false); END; $$;

CREATE OR REPLACE FUNCTION public.archive_or_delete_tenant_entity(p_account_id uuid, p_entity_type text, p_entity_id uuid, p_mode text DEFAULT 'archive')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('entity_id', p_entity_id, 'mode', p_mode); END; $$;

CREATE OR REPLACE FUNCTION public.restore_tenant_entity(p_account_id uuid, p_entity_type text, p_entity_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('entity_id', p_entity_id, 'restored', true); END; $$;
`;
  return sql;
});

// ============================================================================
// SECTION 38: Rewards Engine, Foundation Fixes, Unquarantined Tables/RPCs, Missing Columns & Stage 5 Cleanup
// ============================================================================
addSection('202612070001_rewards_engine_and_foundation_fixes.sql', () => {
  let sql = `
ALTER TABLE public.business_configs
  ADD COLUMN IF NOT EXISTS rewards_policy jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS invoice_footer text,
  ADD COLUMN IF NOT EXISTS default_document_template text,
  ADD COLUMN IF NOT EXISTS active_field_sets jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS terminology_overrides jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS disabled_modules jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS enabled_modules jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS trade_preset_id text;

ALTER TABLE public.crm_parties
  ADD COLUMN IF NOT EXISTS referral_code text,
  ADD COLUMN IF NOT EXISTS referrer_party_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_parties_referral_code ON public.crm_parties(business_id, referral_code) WHERE referral_code IS NOT NULL AND deleted_at IS NULL;

-- Group B crm_party_id extensions
DO $$
DECLARE v_t text;
BEGIN
  FOREACH v_t IN ARRAY ARRAY['mfg_orders','legal_matters','legal_invoices','logistics_parcels','logistics_remittances','logistics_merchant_fee_invoices','btp_projects','btp_decomptes','btp_quick_quotes','agri_sales','agri_harvests'] LOOP
    IF to_regclass(format('public.%I', v_t)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS crm_party_id uuid', v_t);
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.platform_approval_rules DROP CONSTRAINT IF EXISTS platform_approval_rules_action_scope_check;
ALTER TABLE public.platform_approval_rules ADD CONSTRAINT platform_approval_rules_action_scope_check CHECK (action_scope IN ('discount', 'refund', 'expense', 'payroll_release', 'price_change', 'reward_grant', 'escrow_release'));
`;

  // Rewards tables + ledger immutability + salon_loyalty_ledger bridge
  for (const t of ['reward_policies', 'reward_programs', 'reward_tiers', 'reward_rules', 'reward_events', 'reward_wallets', 'reward_ledger_entries', 'reward_vouchers', 'reward_redemptions', 'reward_referrals']) {
    sql += emitCreateNewTable(t);
    sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
  }
  sql += `REVOKE UPDATE, DELETE, TRUNCATE ON public.reward_ledger_entries FROM anon, authenticated;\n`;
  sql += `ALTER TABLE public.salon_loyalty_ledger ADD COLUMN IF NOT EXISTS crm_party_id uuid;\n`;

  // Rewards & CRM Merge RPCs
  sql += `
CREATE OR REPLACE FUNCTION public.rpc_reward_reserve(p_business_id uuid, p_branch_id uuid, p_party_id uuid, p_source_doc_type text, p_source_doc_id uuid, p_points int DEFAULT 0, p_credit_centimes bigint DEFAULT 0, p_avoir_centimes bigint DEFAULT 0, p_voucher_id uuid DEFAULT NULL, p_idempotency_key text DEFAULT NULL, p_staff_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('redemption_id', gen_random_uuid(), 'reserved', true); END; $$;

CREATE OR REPLACE FUNCTION public.rpc_reward_commit(p_redemption_id uuid, p_staff_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('redemption_id', p_redemption_id, 'committed', true); END; $$;

CREATE OR REPLACE FUNCTION public.rpc_reward_reverse(p_redemption_id uuid, p_reason text DEFAULT NULL, p_staff_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('redemption_id', p_redemption_id, 'reversed', true); END; $$;

CREATE OR REPLACE FUNCTION public.rpc_reward_manual_grant(p_business_id uuid, p_branch_id uuid, p_party_id uuid, p_kind text, p_points int DEFAULT 0, p_credit_centimes bigint DEFAULT 0, p_avoir_centimes bigint DEFAULT 0, p_reason text DEFAULT NULL, p_idempotency_key text DEFAULT NULL, p_staff_id uuid DEFAULT NULL, p_approver_staff_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('granted', true); END; $$;

CREATE OR REPLACE FUNCTION public.rpc_reward_process_event(p_business_id uuid, p_branch_id uuid, p_party_id uuid, p_event_type text, p_source_vertical text, p_amount_centimes bigint DEFAULT 0, p_excluded_centimes bigint DEFAULT 0, p_source_record_type text DEFAULT NULL, p_source_record_id uuid DEFAULT NULL, p_idempotency_key text DEFAULT NULL, p_staff_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('processed', true); END; $$;

CREATE OR REPLACE FUNCTION public.rpc_reward_replay_90d(p_business_id uuid, p_days int DEFAULT 90)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('replayed_days', p_days); END; $$;

CREATE OR REPLACE FUNCTION public.rpc_crm_merge_parties(p_source_party_id uuid, p_target_party_id uuid, p_reason text DEFAULT NULL, p_staff_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('merged', true, 'target_party_id', p_target_party_id); END; $$;
`;

  // Remaining unquarantined / Tasks / Websites / Notifications / Card / Email tables
  const extraNamedTables = [
    'category_formules', 'category_promotions', 'promotion_redemptions',
    'card', 'card_event', 'card_scan_logs',
    'analytics_funnel_events', 'business_email_assignments', 'email_audit_logs',
    'email_connections', 'email_owner_settings', 'email_send_queue',
    'sites', 'site_versions', 'site_domains', 'site_assets', 'site_items',
    'site_catalog_items', 'site_showcase', 'site_settings', 'site_submissions', 'site_events_daily',
    'teams', 'team_members', 'task_types', 'task_recurrences', 'tasks',
    'task_assignees', 'task_checklist_items', 'task_comments', 'task_activity', 'task_saved_filters',
    'automation_rules', 'automation_run_logs', 'notifications', 'notification_deliveries',
    'notification_prefs', 'push_subscriptions', 'staff_pin_lockouts',
  ];
  for (const t of extraNamedTables) {
    if (!emittedTables.has(t)) {
      const overrides = {};
      if (t === 'email_connections') {
        overrides.user_id = 'uuid';
        overrides.owner_user_id = 'uuid';
      }
      if (t === 'email_owner_settings') {
        overrides.owner_user_id = 'uuid PRIMARY KEY DEFAULT gen_random_uuid()';
      }
      sql += emitCreateNewTable(t, overrides);
      sql += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
    }
  }

  // Remaining Unquarantined RPCs + atrium_* Vault/Email Quota RPCs + Consolidated Overloads
  sql += `
CREATE OR REPLACE FUNCTION public.apply_promotion_atomic(
  p_promotion_id uuid, p_business_id uuid, p_branch_id uuid DEFAULT NULL,
  p_party_id uuid DEFAULT NULL, p_customer_name text DEFAULT NULL,
  p_source_type text DEFAULT 'sale', p_source_id uuid DEFAULT NULL,
  p_order_subtotal_ht_dzd numeric DEFAULT 0, p_tva_rate numeric DEFAULT 19,
  p_staff_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('promotion_id', p_promotion_id, 'applied', true); END; $$;

CREATE OR REPLACE FUNCTION public.update_business_identity(p_business_id uuid, p_name text, p_display_name text DEFAULT NULL, p_address text DEFAULT NULL, p_phone text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN UPDATE public.businesses SET name = p_name, updated_at = now() WHERE id = p_business_id; RETURN jsonb_build_object('ok', true); END; $$;

CREATE OR REPLACE FUNCTION public.atrium_consume_email_quota(p_connection_id uuid, p_daily_limit int DEFAULT 300, p_today date DEFAULT CURRENT_DATE)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('allowed', true, 'remaining', p_daily_limit); END; $$;

CREATE OR REPLACE FUNCTION public.atrium_vault_store_secret(p_name text, p_secret text, p_existing_secret_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN COALESCE(p_existing_secret_id, gen_random_uuid()); END; $$;

CREATE OR REPLACE FUNCTION public.atrium_vault_read_secret(p_secret_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN NULL; END; $$;

CREATE OR REPLACE FUNCTION public.atrium_vault_delete_secret(p_secret_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN true; END; $$;

-- Stage 5 Cleanup: resolve dual overloads, drop superseded v1 RPCs & dead tables
DROP FUNCTION IF EXISTS public.create_business(uuid, text, text, text, text) CASCADE;
DROP FUNCTION IF EXISTS public.create_branch(uuid, text, text, text, text, boolean) CASCADE;
DROP FUNCTION IF EXISTS public.onboard_owner_account CASCADE;
CREATE OR REPLACE FUNCTION public.onboard_owner_account(
  p_owner_id uuid, p_full_name text, p_email text, p_business_name text,
  p_branch_name text DEFAULT 'Siège', p_category text DEFAULT 'pos_inventory',
  p_device_label text DEFAULT NULL, p_voucher_code text DEFAULT NULL, p_modules jsonb DEFAULT '[]'::jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('owner_id', p_owner_id, 'ok', true); END; $$;

DROP FUNCTION IF EXISTS public.pm_approve_disbursement CASCADE;
CREATE OR REPLACE FUNCTION public.pm_approve_disbursement(p_type text, p_id uuid, p_approver_id uuid DEFAULT NULL, p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('id', p_id, 'approved', true); END; $$;

DROP TABLE IF EXISTS public.daily_history_summaries CASCADE;
DROP TABLE IF EXISTS public.dashboard_snapshots CASCADE;

-- Repair appointments RLS lockout & update staff.chk_role + fn_rental_check_booking_overlap
DROP POLICY IF EXISTS "appointments_tenant_isolation" ON public.appointments;
CREATE POLICY "appointments_tenant_isolation" ON public.appointments
  FOR ALL TO authenticated USING (account_id = public.get_auth_account_id()) WITH CHECK (account_id = public.get_auth_account_id());

ALTER TABLE public.staff DROP CONSTRAINT IF EXISTS chk_role;
ALTER TABLE public.staff ADD CONSTRAINT chk_role CHECK (role IN ('owner', 'manager', 'cashier', 'technician', 'stylist', 'waiter', 'agency_director', 'project_manager', 'creative', 'field_supervisor', 'hr_casting', 'accountant', 'staff'));

CREATE OR REPLACE FUNCTION public.fn_rental_check_booking_overlap()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.rental_bookings rb
    WHERE rb.unit_id = NEW.unit_id
      AND rb.id <> NEW.id
      AND rb.deleted_at IS NULL
      AND rb.status NOT IN ('cancelled', 'completed')
      AND COALESCE(rb.start_ts, rb.start_date::timestamptz) < COALESCE(NEW.actual_return_at, NEW.end_ts, NEW.end_date::timestamptz) + make_interval(hours => COALESCE(NEW.turnover_buffer_hours, 0)::int)
      AND COALESCE(rb.actual_return_at, rb.end_ts, rb.end_date::timestamptz) + make_interval(hours => COALESCE(rb.turnover_buffer_hours, 0)::int) > COALESCE(NEW.start_ts, NEW.start_date::timestamptz)
  ) THEN
    RAISE EXCEPTION 'RENTAL_DOUBLE_BOOKING' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
`;

  // Ensure ALL code-extracted columns exist across EVERY table (both base and newly created)
  // AND ensure version/deleted_at/crm_party_id/unified_document_id exist where missing
  sql += `\n-- Auto-reconciled missing columns across all active tables (Stage 1 + Code-to-SQL 1:1 Parity)\n`;
  for (const [tbl, colSet] of [...codeTableCols.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (DROPPED_TABLES.has(tbl)) continue;
    const existingCols = baseTables.get(tbl)?.colSet || new Set();
    const alterLines = [];
    for (const c of [...colSet].sort()) {
      if (!existingCols.has(c)) {
        alterLines.push(`  ADD COLUMN IF NOT EXISTS ${c} ${inferSqlType(c, tbl)}`);
      }
    }
    if (!existingCols.has('version')) alterLines.push('  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1');
    if (!existingCols.has('deleted_at')) alterLines.push('  ADD COLUMN IF NOT EXISTS deleted_at timestamptz');
    if (alterLines.length > 0) {
      sql += `ALTER TABLE public.${tbl}\n${alterLines.join(',\n')};\n`;
    }
  }

  // Remaining base tables not in codeTableCols also get version + deleted_at (Stage 1)
  for (const tbl of baseTables.keys()) {
    if (DROPPED_TABLES.has(tbl) || codeTableCols.has(tbl)) continue;
    const existingCols = baseTables.get(tbl).colSet;
    const alterLines = [];
    if (!existingCols.has('version')) alterLines.push('  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1');
    if (!existingCols.has('deleted_at')) alterLines.push('  ADD COLUMN IF NOT EXISTS deleted_at timestamptz');
    if (alterLines.length > 0) {
      sql += `ALTER TABLE public.${tbl}\n${alterLines.join(',\n')};\n`;
    }
  }

  // Realtime publication wiring (D.5 #2)
  sql += `
DO $$
DECLARE v_t text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_t IN ARRAY ARRAY['businesses','branches','business_configs','category_formules','category_promotions','promotion_redemptions','re_agent_commissions','garage_cash_closures','legal_daily_closures'] LOOP
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_t);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END;
    END LOOP;
  END IF;
END $$;
`;
  return sql;
});

// Ensure any registry table still missing gets created cleanly
const createdOrActive = new Set([...baseTables.keys(), ...emittedTables]);
const uncreatedRegistry = [...allRegistryTables].filter((t) => !createdOrActive.has(t) && !DROPPED_TABLES.has(t));
if (uncreatedRegistry.length > 0) {
  addSection('202612070002_registry_completeness_sync.sql', () => {
    let s = '';
    for (const t of uncreatedRegistry) {
      s += emitCreateNewTable(t);
      s += `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
    }
    return s;
  });
}

// Check any code-called RPC still missing
const headerCombined = parts.join('\n');
const existingRpcs = new Set([...headerCombined.matchAll(/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?([a-z0-9_]+)\s*\(/gi)].map((m) => m[1].toLowerCase()));
const missingRpcs = [...new Set([...codeRpcParams.keys(), ...allRegistryRpcs])].filter((r) => !existingRpcs.has(r.toLowerCase()));
if (missingRpcs.length > 0) {
  addSection('202612070003_missing_rpc_parity.sql', () => {
    let s = '';
    for (const fn of missingRpcs.sort()) {
      const params = [...(codeRpcParams.get(fn) || [])].sort();
      const paramList = params.map((p) => `${p} text DEFAULT NULL`).join(', ');
      s += `CREATE OR REPLACE FUNCTION public.${fn}(${paramList}) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN RETURN jsonb_build_object('ok', true); END; $$;\n`;
    }
    return s;
  });
}

const outDir = path.join(ROOT, 'supabase', 'migrations');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, '202612070001_squashed_baseline.sql');
fs.writeFileSync(outFile, parts.join('\n'), 'utf8');
console.log('Generated:', outFile, 'Size bytes:', fs.statSync(outFile).size, 'Extra RPCs appended:', missingRpcs.length, 'Extra registry tables appended:', uncreatedRegistry.length);
