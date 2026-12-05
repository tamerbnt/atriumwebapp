import React from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart2,
  Briefcase,
  Building2,
  Calendar,
  Car,
  Check,
  CheckSquare,
  CreditCard,
  Eye,
  Factory,
  FileText,
  Focus,
  Globe,
  GraduationCap,
  History,
  Home,
  Kanban,
  Layers,
  Layout,
  LayoutDashboard,
  Package,
  Pencil,
  Play,
  Plus,
  Printer,
  Scale,
  Settings,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Sun,
  Tractor,
  Truck,
  User,
  Users,
  Zap,
} from 'lucide-react';
import type { SupportedLanguage } from '../../types/index';
import type {
  QuickActionVerb,
  SearchGroupKey,
  SearchIconKey,
  SearchMatch,
  SearchTone,
} from '../../utils/search/searchTypes';

export const HighlightText: React.FC<{
  text: string;
  ranges?: Array<[number, number]>;
}> = React.memo(({ text, ranges }) => {
  if (!ranges || ranges.length === 0) {
    return <>{text}</>;
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < ranges.length; i++) {
    const [start, end] = ranges[i];
    if (start > cursor) {
      parts.push(<React.Fragment key={`t-${cursor}`}>{text.slice(cursor, start)}</React.Fragment>);
    }
    if (end > start) {
      parts.push(
        <mark
          key={`m-${start}-${end}`}
          className="bg-[color-mix(in_srgb,var(--brand-fill)_18%,transparent)] text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] rounded-[3px] px-[1.5px] font-semibold"
        >
          {text.slice(start, end)}
        </mark>
      );
    }
    cursor = Math.max(cursor, end);
  }

  if (cursor < text.length) {
    parts.push(<React.Fragment key={`tail-${cursor}`}>{text.slice(cursor)}</React.Fragment>);
  }

  return <>{parts}</>;
});
HighlightText.displayName = 'HighlightText';

export function renderSearchEntityIcon(icon: SearchIconKey, size = 15): React.ReactNode {
  const props = { size, strokeWidth: 1.65 };
  switch (icon) {
    case 'home':
      return <Home {...props} />;
    case 'dashboard':
      return <LayoutDashboard {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'user':
      return <User {...props} />;
    case 'calendar':
      return <Calendar {...props} />;
    case 'shopping_bag':
      return <ShoppingBag {...props} />;
    case 'package':
      return <Package {...props} />;
    case 'credit_card':
      return <CreditCard {...props} />;
    case 'file_text':
      return <FileText {...props} />;
    case 'history':
      return <History {...props} />;
    case 'settings':
      return <Settings {...props} />;
    case 'staff':
      return <Users {...props} />;
    case 'tasks':
      return <CheckSquare {...props} />;
    case 'website':
      return <Globe {...props} />;
    case 'bi':
      return <BarChart2 {...props} />;
    case 'truck':
      return <Truck {...props} />;
    case 'car':
      return <Car {...props} />;
    case 'building':
      return <Building2 {...props} />;
    case 'factory':
      return <Factory {...props} />;
    case 'scale':
      return <Scale {...props} />;
    case 'tractor':
      return <Tractor {...props} />;
    case 'stethoscope':
      return <Stethoscope {...props} />;
    case 'graduation_cap':
      return <GraduationCap {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'kanban':
      return <Kanban {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'theme':
      return <Sun {...props} />;
    case 'globe':
      return <Globe {...props} />;
    case 'layers':
      return <Layers {...props} />;
    case 'focus':
      return <Focus {...props} />;
    case 'layout':
      return <Layout {...props} />;
    case 'plus':
      return <Plus {...props} />;
    case 'play':
      return <Play {...props} />;
    case 'check':
      return <Check {...props} />;
    case 'printer':
      return <Printer {...props} />;
    case 'zap':
      return <Zap {...props} />;
    default:
      return <Activity {...props} />;
  }
}

export function renderTrailingVerbIcon(verb: QuickActionVerb, size = 14): React.ReactNode {
  const props = { size, strokeWidth: 1.75 };
  switch (verb) {
    case 'inspect':
      return <Eye {...props} />;
    case 'edit':
      return <Pencil {...props} />;
    case 'sell':
      return <ShoppingBag {...props} />;
    case 'new_task':
      return <CheckSquare {...props} />;
    case 'complete_task':
      return <Check {...props} />;
    case 'print':
      return <Printer {...props} />;
    case 'run':
    default:
      return <ArrowUpRight {...props} />;
  }
}

export function getToneTileClasses(tone: SearchTone, isSelected: boolean): string {
  if (isSelected) {
    switch (tone) {
      case 'blue':
        return 'bg-blue-600 text-white dark:bg-blue-500';
      case 'emerald':
        return 'bg-emerald-600 text-white dark:bg-emerald-500';
      case 'amber':
        return 'bg-amber-600 text-white dark:bg-amber-500';
      case 'brand':
        return 'bg-[var(--brand-fill,#C9461F)] text-white';
      case 'neutral':
      default:
        return 'bg-[var(--text-1,#17130F)] text-white dark:bg-white dark:text-[#17130F]';
    }
  }

  switch (tone) {
    case 'brand':
      return 'bg-[color-mix(in_srgb,var(--brand-fill)_12%,transparent)] text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]';
    case 'blue':
      return 'bg-blue-500/12 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400';
    case 'emerald':
      return 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-400';
    case 'amber':
      return 'bg-amber-500/14 text-amber-700 dark:bg-amber-400/18 dark:text-amber-400';
    case 'neutral':
    default:
      return 'bg-[#EFE9E2] dark:bg-[#2B2825] text-[var(--text-2,#5A5047)] dark:text-[var(--text-dark-2,#A99E92)]';
  }
}

export function getGroupHeaderMeta(
  group: SearchGroupKey | 'recents',
  language: SupportedLanguage
): {
  label: string;
  dotClass: string;
  labelClass: string;
  pillClass: string;
} {
  if (group === 'recents') {
    return {
      label: language === 'ar' ? 'عمليات البحث الأخيرة' : language === 'fr' ? 'Récents' : 'Recent',
      dotClass: 'bg-[var(--text-3,#766C62)]',
      labelClass: 'text-[var(--text-2,#5A5047)] dark:text-[var(--text-dark-2,#A99E92)]',
      pillClass: 'bg-[#EFE9E2] dark:bg-[#2B2825] text-[var(--text-2,#5A5047)] dark:text-[var(--text-dark-2,#A99E92)]',
    };
  }
  if (group === 'actions') {
    return {
      label:
        language === 'ar'
          ? 'إجراءات سريعة'
          : language === 'fr'
          ? 'Actions rapides'
          : 'Quick Actions',
      dotClass: 'bg-[var(--brand-fill,#C9461F)]',
      labelClass: 'text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]',
      pillClass:
        'bg-[color-mix(in_srgb,var(--brand-fill)_12%,transparent)] text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]',
    };
  }
  if (group === 'screens') {
    return {
      label: language === 'ar' ? 'الشاشات' : language === 'fr' ? 'Écrans' : 'Screens',
      dotClass: 'bg-blue-600 dark:bg-blue-400',
      labelClass: 'text-blue-600 dark:text-blue-400',
      pillClass: 'bg-blue-500/12 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400',
    };
  }
  return {
    label:
      language === 'ar'
        ? 'بيانات النشاط'
        : language === 'fr'
        ? 'Données du secteur'
        : 'Category Data',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    labelClass: 'text-emerald-700 dark:text-emerald-400',
    pillClass: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-400',
  };
}

export function getTrailingActionTooltip(
  match: SearchMatch,
  language: SupportedLanguage
): string {
  const ta = match.doc.trailingAction;
  if (!ta) return '';
  if (language === 'ar') return ta.labelAr;
  if (language === 'fr') return ta.labelFr;
  return ta.labelEn;
}
