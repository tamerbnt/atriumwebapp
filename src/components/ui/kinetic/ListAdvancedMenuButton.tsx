import React, { useMemo } from 'react';
import {
  Maximize2,
  Minimize2,
  MoreVertical,
  Printer,
  RotateCcw,
  Rows2,
  Rows3,
  Rows4,
} from 'lucide-react';
import { LiveDropdownMenu, LiveMenuItem } from '../live/LiveDropdownMenu';
import { LiveIconButton } from '../live/LiveIconButton';
import { useScreenFocus } from './ScreenFocusContext';
import { setDensityAction, useAtriumSelector } from '../../../services/store';
import type { AppDensity } from '../../../types/index';

export interface ListAdvancedMenuButtonProps {
  language?: string;
  podId?: string | null;
  canResetFilters?: boolean;
  onResetAllFilters?: () => void;
  onPrint?: () => void;
  showRowDensity?: boolean;
  extraItems?: LiveMenuItem[];
  className?: string;
}

export const ListAdvancedMenuButton: React.FC<ListAdvancedMenuButtonProps> =
  React.memo(
    ({
      language = 'fr',
      podId = null,
      canResetFilters = false,
      onResetAllFilters,
      onPrint,
      showRowDensity = true,
      extraItems,
      className = '',
    }) => {
      const focusCtx = useScreenFocus();
      const density: AppDensity = useAtriumSelector((s) => s.density || 'default');
      const isAr = language === 'ar';
      const isEn = language === 'en';
      const isExpanded = Boolean(focusCtx?.isExpanded);

      const labels = useMemo(
        () => ({
          menuAria: isAr
            ? 'خيارات متقدمة للقائمة'
            : isEn
            ? 'Advanced list options'
            : 'Options avancées de la liste',
          expand: isAr
            ? 'توسيع القائمة'
            : isEn
            ? 'Expand List'
            : 'Agrandir la liste',
          expandDesc: isAr
            ? 'استغلال مساحة المؤشرات العلوية'
            : isEn
            ? 'Collapse upper KPI pods'
            : 'Masquer les indicateurs du haut',
          restore: isAr
            ? 'استعادة العرض'
            : isEn
            ? 'Restore View'
            : 'Restaurer la vue',
          restoreDesc: isAr
            ? 'إظهار بطاقات الملخص العلوية'
            : isEn
            ? 'Show KPI and summary pods'
            : 'Afficher les indicateurs du haut',
          print: isAr
            ? 'طباعة القائمة'
            : isEn
            ? 'Print List'
            : 'Imprimer la liste',
          densityHeader: isAr
            ? 'حجم الصفوف'
            : isEn
            ? 'Row size'
            : 'Taille des lignes',
          densityCompact: isAr
            ? 'صفوف مكثفة'
            : isEn
            ? 'Compact rows'
            : 'Lignes compactes',
          densityDefault: isAr
            ? 'صفوف قياسية'
            : isEn
            ? 'Default rows'
            : 'Lignes standard',
          densityComfortable: isAr
            ? 'صفوف مريحة'
            : isEn
            ? 'Comfortable rows'
            : 'Lignes confortables',
          reset: isAr
            ? 'إعادة تعيين الفلاتر والبحث'
            : isEn
            ? 'Reset Filters & Search'
            : 'Réinitialiser les filtres',
        }),
        [isAr, isEn]
      );

      if (!focusCtx?.eligible) {
        return null;
      }

      const items: LiveMenuItem[] = [
        {
          id: 'toggle-expand-pod',
          label: isExpanded ? labels.restore : labels.expand,
          description: isExpanded ? labels.restoreDesc : labels.expandDesc,
          icon: isExpanded ? (
            <Minimize2 size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          ) : (
            <Maximize2 size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          ),
          onClick: () => focusCtx.requestToggleExpand(podId),
        },
        {
          id: 'print-current-pod',
          label: labels.print,
          icon: <Printer size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />,
          onClick: () => {
            if (onPrint) {
              onPrint();
            } else {
              focusCtx.printPod(podId);
            }
          },
        },
      ];

      if (showRowDensity) {
        items.push({ type: 'separator' });
        items.push({ type: 'header', label: labels.densityHeader });
        items.push(
          {
            id: 'row-density-compact',
            label: labels.densityCompact,
            icon: <Rows4 size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />,
            selected: density === 'compact',
            onClick: () => setDensityAction('compact'),
          },
          {
            id: 'row-density-default',
            label: labels.densityDefault,
            icon: <Rows3 size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />,
            selected: density === 'default',
            onClick: () => setDensityAction('default'),
          },
          {
            id: 'row-density-comfortable',
            label: labels.densityComfortable,
            icon: <Rows2 size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />,
            selected: density === 'comfortable',
            onClick: () => setDensityAction('comfortable'),
          }
        );
      }

      if (onResetAllFilters) {
        items.push({ type: 'separator' });
        items.push({
          id: 'reset-filters',
          label: labels.reset,
          icon: <RotateCcw size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />,
          disabled: !canResetFilters,
          onClick: () => onResetAllFilters(),
        });
      }

      if (extraItems && extraItems.length > 0) {
        items.push({ type: 'separator' });
        items.push(...extraItems);
      }

      return (
        <div className={`shrink-0 no-print ${className}`}>
          <LiveDropdownMenu
            placement={isAr ? 'bottom-start' : 'bottom-end'}
            aria-label={labels.menuAria}
            items={items}
            trigger={(triggerProps, { open }) => (
              <LiveIconButton
                ref={triggerProps.ref as React.Ref<HTMLButtonElement>}
                type="button"
                size={40}
                shape="squircle"
                tone={isExpanded ? 'outline' : 'soft'}
                aria-label={labels.menuAria}
                aria-haspopup={triggerProps['aria-haspopup']}
                aria-expanded={triggerProps['aria-expanded']}
                title={labels.menuAria}
                onClick={triggerProps.onClick}
                style={
                  open || isExpanded
                    ? undefined
                    : ({ '--atr-soft': 'var(--atr-elev)' } as React.CSSProperties)
                }
                className={
                  open || isExpanded
                    ? 'bg-[var(--atr-hl)] text-[var(--brand-text)] [--sq-stroke:var(--pri)]'
                    : 'toolbar-white-btn bg-[var(--card)] hover:bg-[var(--hover)]'
                }
                icon={<MoreVertical size={16} strokeWidth={2} aria-hidden="true" />}
              />
            )}
          />
        </div>
      );
    }
  );

ListAdvancedMenuButton.displayName = 'ListAdvancedMenuButton';
