import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCollectionContract,
  mergeCollectionById,
} from '../lib/dataAccessContract.ts';
import {
  CURRENT_STORAGE_CACHE_VERSION,
  STORAGE_CACHE_VERSION_KEY,
  getRegisteredVerticalCacheKeysByFamily,
  runStorageCacheMigrations,
  type StorageLike,
} from './storageCacheMigration.ts';
import { REGISTERED_LOCAL_STORAGE_KEYS } from '../config/localStorageRegistry.ts';
import { DOCUMENTED_RESERVED_TABLES, LEGACY_QUEUE_TABLE_ALIASES } from '../lib/supabase/schemaRegistry.ts';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    store,
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

test('DataAccessContract supports list, get, create with client UUID, update, delete, hydrate, and subscribe', async () => {
  interface Incident {
    id: string;
    title: string;
    status: 'Open' | 'Resolved';
  }

  let items: Incident[] = [];
  const notifications: Incident[][] = [];

  const contract = createCollectionContract<Incident>({
    table: 'btp_safety_incidents',
    vertical: 'construction_contractor',
    getItems: () => items,
    setItems: (updater) => {
      items = updater(items);
    },
    remote: {
      upsert: async () => {},
      softDelete: async () => {},
      restore: async () => {},
    },
  });

  const unsub = contract.subscribe((snapshot) => {
    notifications.push(snapshot);
  });

  const created = await contract.create(
    { title: 'Port casque manquant', status: 'Open' },
    { skipUndo: true }
  );
  assert.ok(created.id.length > 8, 'create should auto-assign deterministic/UUID ID');
  assert.equal(contract.list().length, 1);
  assert.equal(contract.get(created.id)?.title, 'Port casque manquant');

  const updated = await contract.update(created.id, { status: 'Resolved' }, { skipUndo: true });
  assert.equal(updated?.status, 'Resolved');
  assert.equal(contract.get(created.id)?.status, 'Resolved');

  const hydrated = contract.hydrate([
    { id: created.id, title: 'Port casque corrigé', status: 'Resolved' },
    { id: 'inc_remote_2', title: 'Échafaudage vérifié', status: 'Open' },
  ]);
  assert.equal(hydrated.length, 2);
  assert.equal(contract.get('inc_remote_2')?.title, 'Échafaudage vérifié');

  const deleted = await contract.delete(created.id, { skipUndo: true });
  assert.equal(deleted, true);
  assert.equal(contract.list().length, 1);
  assert.ok(notifications.length >= 4);

  unsub();
});

test('mergeCollectionById preserves local optimistic items while updating matching remote rows', () => {
  const merged = mergeCollectionById(
    [
      { id: 'a', label: 'old-a' },
      { id: 'local-only', label: 'pending-sync' },
    ],
    [{ id: 'a', label: 'remote-a' }, { id: 'b', label: 'remote-b' }]
  );
  assert.equal(merged.length, 3);
  assert.equal(merged.find((x) => x.id === 'a')?.label, 'remote-a');
  assert.equal(merged.find((x) => x.id === 'local-only')?.label, 'pending-sync');
});

test('runStorageCacheMigrations safely migrates legacy aliases, unwraps v1 envelopes, and stays idempotent', () => {
  assert.ok(REGISTERED_LOCAL_STORAGE_KEYS.has(STORAGE_CACHE_VERSION_KEY));

  const mem = createMemoryStorage({
    atrium_app_state_v1: JSON.stringify({ businesses: [{ id: 'b1' }] }),
    atrium_contractor_incidents_v2: JSON.stringify({
      items: [{ id: 'inc_1', title: 'Test' }, null, 'corrupt'],
    }),
    atrium_legal_fee_invoices_v2: JSON.stringify([
      { id: 'inv_1', invoiceNumber: 'HNR-01' },
      null,
    ]),
  });

  const firstRun = runStorageCacheMigrations(mem);
  assert.equal(firstRun.version, CURRENT_STORAGE_CACHE_VERSION);
  assert.ok(firstRun.legacyKeysCleaned.includes('atrium_app_state_v1'));
  assert.ok(mem.getItem('atrium_erp_desktop_v2')?.includes('b1'));
  assert.equal(mem.getItem('atrium_app_state_v1'), null);

  const normalizedIncidents = JSON.parse(mem.getItem('atrium_contractor_incidents_v2') || '[]');
  assert.equal(Array.isArray(normalizedIncidents), true);
  assert.equal(normalizedIncidents.length, 1);
  assert.equal(normalizedIncidents[0].id, 'inc_1');

  const secondRun = runStorageCacheMigrations(mem);
  assert.equal(secondRun.version, CURRENT_STORAGE_CACHE_VERSION);
  assert.equal(secondRun.migratedAt, firstRun.migratedAt);
});

test('schema registry covers vertical storage families and legacy queue table aliases', () => {
  const expectedFamilies = [
    'medical',
    'garage',
    'realestate',
    'manufacturing',
    'legal',
    'logistics',
    'contractor',
    'agriculture',
  ] as const;
  for (const family of expectedFamilies) {
    assert.ok(
      getRegisteredVerticalCacheKeysByFamily(family).length >= 5,
      `Expected registered cache keys for family: ${family}`
    );
  }
  assert.ok(DOCUMENTED_RESERVED_TABLES.length >= 20);
  assert.equal(LEGACY_QUEUE_TABLE_ALIASES.members, 'gym_members');
});

test('DataAccessContract preserves deterministic scoping and merge idempotency across updates and deletes', async () => {
  interface Vehicle {
    id: string;
    plateNumber: string;
    branchId?: string;
  }
  let state: Vehicle[] = [];
  const remoteUpserts: string[] = [];
  const remoteDeletes: string[] = [];

  const contract = createCollectionContract<Vehicle>({
    table: 'garage_vehicles',
    vertical: 'auto_garage',
    getItems: () => state,
    setItems: (updater) => {
      state = updater(state);
    },
    scope: {
      getBusinessId: () => 'biz_garage',
      getBranchId: () => 'branch_garage_main',
      scopeItem: (v) => ({ ...v, branchId: v.branchId || 'branch_garage_main' }),
    },
    remote: {
      upsert: async (v) => {
        remoteUpserts.push(v.id);
      },
      softDelete: async (id) => {
        remoteDeletes.push(id);
      },
    },
  });

  const v1 = await contract.create({ plateNumber: '01234-121-16' }, { skipUndo: true });
  assert.equal(v1.branchId, 'branch_garage_main');
  assert.equal(remoteUpserts.length, 1);

  const missingUpdate = await contract.update('non_existent', { plateNumber: '00000' }, { skipUndo: true });
  assert.equal(missingUpdate, null);

  const missingDelete = await contract.delete('non_existent', { skipUndo: true });
  assert.equal(missingDelete, false);

  const updated = await contract.update(v1.id, (prev) => ({ ...prev, plateNumber: '09999-121-16' }), {
    skipUndo: true,
  });
  assert.equal(updated?.plateNumber, '09999-121-16');
  assert.equal(remoteUpserts.length, 2);

  assert.equal(await contract.delete(v1.id, { skipUndo: true }), true);
  assert.deepEqual(remoteDeletes, [v1.id]);
});
