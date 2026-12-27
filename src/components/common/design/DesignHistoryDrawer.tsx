import React, { useCallback, useEffect, useState } from 'react';
import { Bot, History, Loader2, RotateCcw, User } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { AtriumButton } from '../../ui/AtriumButton';
import { authenticatedFetch, parseJsonSafe } from '../../../lib/supabase/authenticatedFetch';
import { showToast } from '../../../services/store';

export interface DesignSnapshotRow {
  id: string;
  versionNumber: number;
  authorType: 'owner' | 'staff' | 'ai_agent' | string;
  authorLabel: string;
  apiKeyPrefix?: string;
  summary: string;
  diffSummary: Array<{ path: string; before?: unknown; after?: unknown; label?: string }>;
  restoredFromSnapshotId?: string;
  createdAt: string;
}

interface DesignHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  businessId: string;
  surface: 'website_site' | 'print_template' | 'card_branding';
  targetId: string;
  title?: string;
  language: string;
  canRestore?: boolean;
  onRestored?: (newVersion?: number) => void;
}

export const DesignHistoryDrawer: React.FC<DesignHistoryDrawerProps> = ({
  open,
  onClose,
  businessId,
  surface,
  targetId,
  title,
  language,
  canRestore = true,
  onRestored,
}) => {
  const isAr = language === 'ar';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : language === 'en' ? en : fr);

  const [loading, setLoading] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<DesignSnapshotRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!businessId || !targetId) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ businessId, surface, targetId });
      const resp = await authenticatedFetch(`/api/mcp/design-history?${qs.toString()}`);
      const json = (
        await parseJsonSafe<{ ok?: boolean; snapshots?: DesignSnapshotRow[]; error?: string }>(resp)
      ).data;
      if (!resp.ok || !json?.ok) {
        setError(json?.error || L('Unable to load history.', 'Impossible de charger l’historique.', 'تعذر تحميل السجل.'));
        setSnapshots([]);
      } else {
        setSnapshots(Array.isArray(json.snapshots) ? json.snapshots : []);
      }
    } catch {
      setError(L('Connect online to view saved versions.', 'Connectez-vous pour consulter les versions.', 'اتصل بالإنترنت لعرض الإصدارات المحفوظة.'));
    } finally {
      setLoading(false);
    }
  }, [businessId, surface, targetId, isAr, language]);

  useEffect(() => {
    if (open) {
      void fetchHistory();
    }
  }, [open, fetchHistory]);

  const handleRestore = async (snap: DesignSnapshotRow) => {
    if (!canRestore || restoringId) return;
    setRestoringId(snap.id);
    try {
      const resp = await authenticatedFetch(`/api/mcp/design-history/${encodeURIComponent(snap.id)}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId }),
      });
      const json = (
        await parseJsonSafe<{ ok?: boolean; result?: { version?: number }; error?: string }>(resp)
      ).data;
      if (!resp.ok || !json?.ok) {
        showToast({
          type: 'error',
          title: L('Restore Failed', 'Restauration échouée', 'فشلت الاستعادة'),
          message: json?.error || L('Could not restore version.', 'Impossible de restaurer cette version.', 'تعذر استعادة هذا الإصدار.'),
        });
      } else {
        showToast({
          type: 'success',
          title: L('Version Restored', 'Version restaurée', 'تمت استعادة الإصدار'),
          message: L(
            `Restored v${snap.versionNumber} as new version v${json.result?.version ?? snap.versionNumber + 1}.`,
            `Version v${snap.versionNumber} restaurée en v${json.result?.version ?? snap.versionNumber + 1}.`,
            `تمت استعادة الإصدار v${snap.versionNumber} كإصدار جديد v${json.result?.version ?? snap.versionNumber + 1}.`
          ),
        });
        onRestored?.(json.result?.version);
        void fetchHistory();
      }
    } catch {
      showToast({
        type: 'error',
        title: L('Network Error', 'Erreur réseau', 'خطأ في الشبكة'),
        message: L('Network error while restoring.', 'Erreur réseau lors de la restauration.', 'خطأ في الشبكة أثناء الاستعادة.'),
      });
    } finally {
      setRestoringId(null);
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const locale = isAr ? 'ar-DZ' : language === 'en' ? 'en-GB' : 'fr-FR';
    return d.toLocaleString(locale, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={title || L('Version History & Undo', 'Historique des versions & annulation', 'سجل الإصدارات والتراجع')}
      maxWidth="lg"
    >
      <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
        {loading ? (
          <div className="flex items-center justify-center py-10 text-sm text-[var(--muted)] gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{L('Loading saved versions...', 'Chargement des versions...', 'جاري تحميل الإصدارات...')}</span>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 text-sm text-[var(--muted)]">
            {error}
          </div>
        ) : snapshots.length === 0 ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-6 text-center space-y-2">
            <History className="h-6 w-6 mx-auto text-[var(--muted)]" />
            <p className="text-sm text-[var(--muted)]">
              {L(
                'No saved versions yet — changes committed by you or a connected AI agent will appear here.',
                'Aucune version enregistrée — vos modifications ou celles d’un agent IA apparaîtront ici.',
                'لا توجد إصدارات محفوظة بعد — ستظهر التعديلات التي تحفظها أنت أو وكيل الذكاء الاصطناعي هنا.'
              )}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--card)] overflow-hidden">
            {snapshots.map((snap) => {
              const isAi = snap.authorType === 'ai_agent';
              return (
                <div key={snap.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded-md border border-[var(--line)] text-[var(--ink)]">
                        v{snap.versionNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)]">
                        {isAi ? <Bot className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                        {snap.authorLabel}
                        {snap.apiKeyPrefix ? ` · ••••${snap.apiKeyPrefix.slice(-4)}` : ''}
                      </span>
                      <span className="text-xs tabular-nums text-[var(--muted)]">
                        {formatTime(snap.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--ink)] break-words">
                      {snap.summary || L('Design update', 'Mise à jour du design', 'تحديث التصميم')}
                    </p>
                    {Array.isArray(snap.diffSummary) && snap.diffSummary.length > 0 && (
                      <p className="text-xs text-[var(--muted)]">
                        {snap.diffSummary
                          .slice(0, 4)
                          .map((d) => d.label || d.path)
                          .join(' · ')}
                        {snap.diffSummary.length > 4 ? ` +${snap.diffSummary.length - 4}` : ''}
                      </p>
                    )}
                  </div>
                  {canRestore && (
                    <AtriumButton
                      variant="secondary"
                      size="sm"
                      className="min-h-[44px] sm:min-h-[36px] shrink-0"
                      disabled={Boolean(restoringId)}
                      onClick={() => void handleRestore(snap)}
                    >
                      {restoringId === snap.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      <span>{L('Restore', 'Restaurer', 'استعادة')}</span>
                    </AtriumButton>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};
