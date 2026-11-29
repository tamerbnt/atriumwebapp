import {
  cloneSnapshot,
  pickLocalizedText,
  registerUndoEntry,
} from '../services/undoEngine';
import type { SupportedLanguage, UndoVerticalKey } from '../types/index';
import { toValidUuid } from './supabase/client';
import { syncCoordinator } from './supabase/syncCoordinator';
import { isPhase2_5TableQuarantined } from '../config/featureFlags';

export interface ContractWriteOptions {
  /** Skip registering an undo entry for background/system updates */
  skipUndo?: boolean;
  /** Override entity display label in undo toast */
  entityLabel?: string;
  /** Localized action summary for undo toast */
  summary?: {
    fr: string;
    en: string;
    ar?: string;
  };
  /** Staff ID recorded in soft-delete audit metadata */
  actorStaffId?: string;
  /** Account/Business/Branch trace context if syncing to Supabase */
  syncContext?: {
    accountId?: string;
    businessId?: string;
    branchId?: string;
    staffId?: string;
  };
}

export interface DataAccessContract<T extends { id: string }> {
  readonly table: string;
  list(predicate?: (item: T) => boolean): T[];
  get(id: string): T | undefined;
  create(item: Omit<T, 'id'> & { id?: string }, options?: ContractWriteOptions): Promise<T>;
  update(
    id: string,
    patchOrUpdater: Partial<T> | ((prev: T) => T),
    options?: ContractWriteOptions
  ): Promise<T | null>;
  delete(id: string, options?: ContractWriteOptions): Promise<boolean>;
  hydrate(remoteRows: T[]): T[];
  subscribe(listener: (items: T[]) => void): () => void;
}

export interface CreateCollectionContractConfig<T extends { id: string }> {
  /** Canonical PostgreSQL table name */
  table: string;
  /** Vertical identifier for undo stack grouping */
  vertical: UndoVerticalKey;
  /** Read current state snapshot */
  getItems: () => T[];
  /** Replace collection state cleanly */
  setItems: (updater: (prev: T[]) => T[]) => void;
  /** Optional business/branch scope helpers */
  scope?: {
    getBusinessId?: () => string | undefined;
    getBranchId?: () => string | undefined;
    getLanguage?: () => SupportedLanguage;
    getActorStaffId?: () => string | undefined;
    scopeItem?: (item: T) => T;
  };
  /** Optional remote upsert/softDelete adapters (defaults to syncCoordinator) */
  remote?: {
    upsert?: (item: T) => Promise<unknown>;
    softDelete?: (id: string, staffId?: string) => Promise<unknown>;
    restore?: (id: string, staffId?: string) => Promise<unknown>;
  };
  /** Convert domain object to Supabase row payload when using default syncCoordinator */
  toDbRow?: (item: T) => Record<string, unknown>;
}

function generateDeterministicClientUuid(prefix = 'ent'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return toValidUuid(`${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
}

export function mergeCollectionById<T extends { id: string }>(
  localItems: T[],
  remoteItems: T[]
): T[] {
  if (!remoteItems || remoteItems.length === 0) return localItems;
  const map = new Map<string, T>();
  for (const item of localItems) map.set(item.id, item);
  for (const item of remoteItems) map.set(item.id, item);
  return Array.from(map.values());
}

/**
 * Unified Data Access Contract (Phase 5 Section 9).
 *
 * Standardizes CRUD + `subscribe` + `hydrate` across both Group A (`store.ts`)
 * slices and Group B (`*Data.ts`) hooks with:
 * - Client-generated UUID fallback
 * - Optimistic state mutation + `registerUndoEntry` redo/undo symmetry
 * - Offline-first Supabase sync via explicit service adapter or `syncCoordinator`
 */
export function createCollectionContract<T extends { id: string }>(
  config: CreateCollectionContractConfig<T>
): DataAccessContract<T> {
  const listeners = new Set<(items: T[]) => void>();

  const notifyListeners = () => {
    const snapshot = config.getItems();
    listeners.forEach((listener) => {
      try {
        listener(snapshot);
      } catch {
        // Ignore subscriber callback failure
      }
    });
  };

  const applyItemScope = (item: T): T =>
    config.scope?.scopeItem ? config.scope.scopeItem(item) : item;

  const pushRemoteUpsert = async (item: T, options?: ContractWriteOptions) => {
    if (isPhase2_5TableQuarantined(config.table)) return;
    try {
      if (config.remote?.upsert) {
        await config.remote.upsert(item);
        return;
      }
      const payload = config.toDbRow ? config.toDbRow(item) : (item as unknown as Record<string, unknown>);
      await syncCoordinator.mutateOrQueueUpsert(
        config.table,
        payload,
        options?.entityLabel ? { entityLabel: options.entityLabel } : undefined
      );
    } catch {
      // Errors are queued/logged inside syncCoordinator
    }
  };

  const pushRemoteSoftDelete = async (id: string, actorStaffId?: string) => {
    if (isPhase2_5TableQuarantined(config.table)) return;
    try {
      if (config.remote?.softDelete) {
        await config.remote.softDelete(id, actorStaffId);
        return;
      }
      await syncCoordinator.softDeleteRow(config.table, id, actorStaffId);
    } catch {
      // Queued cleanly offline
    }
  };

  const pushRemoteRestore = async (item: T, actorStaffId?: string, options?: ContractWriteOptions) => {
    if (isPhase2_5TableQuarantined(config.table)) return;
    try {
      if (config.remote?.restore) {
        await config.remote.restore(item.id, actorStaffId);
      } else {
        await syncCoordinator.restoreRow(config.table, item.id, actorStaffId);
      }
      await pushRemoteUpsert(item, options);
    } catch {
      // Ignore offline errors
    }
  };

  return {
    table: config.table,

    list(predicate?: (item: T) => boolean): T[] {
      const items = config.getItems();
      return predicate ? items.filter(predicate) : items;
    },

    get(id: string): T | undefined {
      return config.getItems().find((item) => item.id === id);
    },

    async create(
      input: Omit<T, 'id'> & { id?: string },
      options?: ContractWriteOptions
    ): Promise<T> {
      const id = input.id && input.id.trim() ? input.id : generateDeterministicClientUuid(config.table);
      const created = applyItemScope({ ...(input as T), id });
      const snapshot = cloneSnapshot(created);

      config.setItems((prev) => {
        const filtered = prev.filter((item) => item.id !== created.id);
        return [created, ...filtered];
      });
      notifyListeners();

      await pushRemoteUpsert(created, options);

      if (!options?.skipUndo) {
        const lang = config.scope?.getLanguage?.() || 'fr';
        const actorStaffId = options?.actorStaffId ?? config.scope?.getActorStaffId?.();
        registerUndoEntry({
          vertical: config.vertical,
          operationType: 'create',
          businessId: config.scope?.getBusinessId?.(),
          branchId: config.scope?.getBranchId?.(),
          entityLabel: options?.entityLabel || created.id,
          summary: pickLocalizedText(
            lang,
            options?.summary
              ? { ...options.summary, ar: options.summary.ar ?? options.summary.fr }
              : {
                  fr: `Création (${config.table})`,
                  en: `Created (${config.table})`,
                  ar: `تم الإنشاء (${config.table})`,
                }
          ),
          undo: () => {
            config.setItems((prev) => prev.filter((item) => item.id !== snapshot.id));
            notifyListeners();
            void pushRemoteSoftDelete(snapshot.id, actorStaffId);
          },
          redo: () => {
            const restored = cloneSnapshot(snapshot);
            config.setItems((prev) =>
              prev.some((item) => item.id === restored.id) ? prev : [restored, ...prev]
            );
            notifyListeners();
            void pushRemoteRestore(restored, actorStaffId, options);
          },
        });
      }

      return created;
    },

    async update(
      id: string,
      patchOrUpdater: Partial<T> | ((prev: T) => T),
      options?: ContractWriteOptions
    ): Promise<T | null> {
      const existing = config.getItems().find((item) => item.id === id);
      if (!existing) return null;

      const beforeSnapshot = cloneSnapshot(existing);
      const nextRaw =
        typeof patchOrUpdater === 'function'
          ? patchOrUpdater(existing)
          : ({ ...existing, ...patchOrUpdater, id: existing.id } as T);
      const nextItem = applyItemScope(nextRaw);
      const afterSnapshot = cloneSnapshot(nextItem);

      config.setItems((prev) => prev.map((item) => (item.id === id ? nextItem : item)));
      notifyListeners();

      await pushRemoteUpsert(nextItem, options);

      if (!options?.skipUndo) {
        const lang = config.scope?.getLanguage?.() || 'fr';
        registerUndoEntry({
          vertical: config.vertical,
          operationType: 'edit',
          businessId: config.scope?.getBusinessId?.(),
          branchId: config.scope?.getBranchId?.(),
          entityLabel: options?.entityLabel || id,
          summary: pickLocalizedText(
            lang,
            options?.summary
              ? { ...options.summary, ar: options.summary.ar ?? options.summary.fr }
              : {
                  fr: `Mise à jour (${config.table})`,
                  en: `Updated (${config.table})`,
                  ar: `تم التحديث (${config.table})`,
                }
          ),
          undo: () => {
            const restored = cloneSnapshot(beforeSnapshot);
            config.setItems((prev) =>
              prev.map((item) => (item.id === id ? restored : item))
            );
            notifyListeners();
            void pushRemoteUpsert(restored, options);
          },
          redo: () => {
            const reapplied = cloneSnapshot(afterSnapshot);
            config.setItems((prev) =>
              prev.map((item) => (item.id === id ? reapplied : item))
            );
            notifyListeners();
            void pushRemoteUpsert(reapplied, options);
          },
        });
      }

      return nextItem;
    },

    async delete(id: string, options?: ContractWriteOptions): Promise<boolean> {
      const existing = config.getItems().find((item) => item.id === id);
      if (!existing) return false;

      const beforeSnapshot = cloneSnapshot(existing);
      const actorStaffId = options?.actorStaffId ?? config.scope?.getActorStaffId?.();

      config.setItems((prev) => prev.filter((item) => item.id !== id));
      notifyListeners();

      await pushRemoteSoftDelete(id, actorStaffId);

      if (!options?.skipUndo) {
        const lang = config.scope?.getLanguage?.() || 'fr';
        registerUndoEntry({
          vertical: config.vertical,
          operationType: 'delete',
          businessId: config.scope?.getBusinessId?.(),
          branchId: config.scope?.getBranchId?.(),
          entityLabel: options?.entityLabel || id,
          summary: pickLocalizedText(
            lang,
            options?.summary
              ? { ...options.summary, ar: options.summary.ar ?? options.summary.fr }
              : {
                  fr: `Suppression (${config.table})`,
                  en: `Deleted (${config.table})`,
                  ar: `تم الحذف (${config.table})`,
                }
          ),
          undo: () => {
            const restored = cloneSnapshot(beforeSnapshot);
            config.setItems((prev) =>
              prev.some((item) => item.id === restored.id) ? prev : [restored, ...prev]
            );
            notifyListeners();
            void pushRemoteRestore(restored, actorStaffId, options);
          },
          redo: () => {
            config.setItems((prev) => prev.filter((item) => item.id !== beforeSnapshot.id));
            notifyListeners();
            void pushRemoteSoftDelete(beforeSnapshot.id, actorStaffId);
          },
        });
      }

      return true;
    },

    hydrate(remoteRows: T[]): T[] {
      let mergedResult: T[] = [];
      config.setItems((prev) => {
        mergedResult = mergeCollectionById(prev, remoteRows);
        return mergedResult;
      });
      notifyListeners();
      return mergedResult;
    },

    subscribe(listener: (items: T[]) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
