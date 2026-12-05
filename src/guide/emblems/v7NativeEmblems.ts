import type { BusinessCategory } from '../../types/index';
import type { EmblemFamily, EmblemGenerator } from '../guideTypes';

export const V7_SPECTRUM_HUES = [
  '#E8473F', // Coral Red
  '#F2B632', // Signature Amber
  '#7CC86E', // Meadow Green
  '#4A9AE0', // Cerulean Blue
  '#B662CC', // Violet
] as const;

export const V7_DARK_GROUND = '#100D0B';
export const V7_WARM_IVORY = '#FBF8F5';
export const V7_CORE_CREAM = '#F2B632';

export type EmblemMotif =
  | 'wheel_spokes'
  | 'dial_clock'
  | 'compass_hub'
  | 'gyro_rings'
  | 'wheat_ear'
  | 'lotus_bloom'
  | 'crown_leaf'
  | 'vital_flower'
  | 'diamond_portal'
  | 'balance_shield'
  | 'arch_frame'
  | 'ribbon_loop'
  | 'plate_stack'
  | 'crate_tiers'
  | 'press_layers'
  | 'beam_strata'
  | 'website_globe'
  | 'preferences_sliders'
  | 'notifications_bell'
  | 'config_gears'
  | 'clients_nodes'
  | 'finance_ledger'
  | 'search_lens'
  | 'menu_rails'
  | 'switcher_branches'
  | 'sidebar_pin'
  | 'language_theme'
  | 'focus_frame';

export interface EmblemVisualSpec {
  key: string;
  family: EmblemFamily;
  generator: EmblemGenerator;
  motif: EmblemMotif;
  accentHex: string;
  palette: [string, string, string, string, string];
  primaryHueIndex: number;
  ringCount: number;
}

/** Shifts a hex color in HSL space to derive a cohesive 5-hue V6/V7 ramp */
function shiftHexHsl(hex: string, degShift: number, satDelta = 0, lightDelta = 0): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  h = (((h * 360 + degShift) % 360) + 360) % 360 / 360;
  s = Math.max(0.28, Math.min(0.92, s + satDelta));
  l = Math.max(0.42, Math.min(0.76, l + lightDelta));

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const rr = Math.round(hue2rgb(p, q, h + 1 / 3) * 255);
  const gg = Math.round(hue2rgb(p, q, h) * 255);
  const bb = Math.round(hue2rgb(p, q, h - 1 / 3) * 255);

  return `#${[rr, gg, bb].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

function buildCategoryPalette(accentHex: string): [string, string, string, string, string] {
  return [
    shiftHexHsl(accentHex, -32, 0.04, 0.04),
    shiftHexHsl(accentHex, -14, 0.02, 0.02),
    accentHex,
    shiftHexHsl(accentHex, 18, 0.02, 0.04),
    shiftHexHsl(accentHex, 42, -0.04, 0.06),
  ];
}

export const CATEGORY_ACCENT_HEX: Record<BusinessCategory, string> = {
  membership_session: '#F26B43',
  appointment_service: '#C76CE0',
  pos_inventory: '#F29332',
  project_milestone: '#4A9EE6',
  rental_booking: '#E8A838',
  education_cohort: '#5CC279',
  freelance_solo: '#5A9BE8',
  trading_commercial: '#EB8834',
  medical_clinic: '#49C79B',
  auto_garage: '#EF5A3E',
  real_estate: '#DE9D3A',
  manufacturing_production: '#4FA4DE',
  legal_accounting: '#9D71DC',
  logistics_delivery: '#3AB6D1',
  construction_contractor: '#EC6A34',
  agriculture_farming: '#79C455',
};

export const CATEGORY_EMBLEM_SPECS: Record<BusinessCategory, EmblemVisualSpec> = {
  membership_session: {
    key: 'cat_membership_session',
    family: 'radial',
    generator: 'ripple',
    motif: 'gyro_rings',
    accentHex: CATEGORY_ACCENT_HEX.membership_session,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.membership_session),
    primaryHueIndex: 0,
    ringCount: 14,
  },
  appointment_service: {
    key: 'cat_appointment_service',
    family: 'petals',
    generator: 'orbit',
    motif: 'lotus_bloom',
    accentHex: CATEGORY_ACCENT_HEX.appointment_service,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.appointment_service),
    primaryHueIndex: 4,
    ringCount: 12,
  },
  pos_inventory: {
    key: 'cat_pos_inventory',
    family: 'stacks',
    generator: 'emit',
    motif: 'plate_stack',
    accentHex: CATEGORY_ACCENT_HEX.pos_inventory,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.pos_inventory),
    primaryHueIndex: 1,
    ringCount: 12,
  },
  project_milestone: {
    key: 'cat_project_milestone',
    family: 'nested_contours',
    generator: 'tunnel',
    motif: 'diamond_portal',
    accentHex: CATEGORY_ACCENT_HEX.project_milestone,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.project_milestone),
    primaryHueIndex: 3,
    ringCount: 14,
  },
  rental_booking: {
    key: 'cat_rental_booking',
    family: 'radial',
    generator: 'orbit',
    motif: 'dial_clock',
    accentHex: CATEGORY_ACCENT_HEX.rental_booking,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.rental_booking),
    primaryHueIndex: 1,
    ringCount: 12,
  },
  education_cohort: {
    key: 'cat_education_cohort',
    family: 'petals',
    generator: 'emit',
    motif: 'crown_leaf',
    accentHex: CATEGORY_ACCENT_HEX.education_cohort,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.education_cohort),
    primaryHueIndex: 2,
    ringCount: 12,
  },
  freelance_solo: {
    key: 'cat_freelance_solo',
    family: 'nested_contours',
    generator: 'orbit',
    motif: 'ribbon_loop',
    accentHex: CATEGORY_ACCENT_HEX.freelance_solo,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.freelance_solo),
    primaryHueIndex: 3,
    ringCount: 14,
  },
  trading_commercial: {
    key: 'cat_trading_commercial',
    family: 'stacks',
    generator: 'tunnel',
    motif: 'crate_tiers',
    accentHex: CATEGORY_ACCENT_HEX.trading_commercial,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.trading_commercial),
    primaryHueIndex: 1,
    ringCount: 14,
  },
  medical_clinic: {
    key: 'cat_medical_clinic',
    family: 'petals',
    generator: 'ripple',
    motif: 'vital_flower',
    accentHex: CATEGORY_ACCENT_HEX.medical_clinic,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.medical_clinic),
    primaryHueIndex: 2,
    ringCount: 12,
  },
  auto_garage: {
    key: 'cat_auto_garage',
    family: 'radial',
    generator: 'tunnel',
    motif: 'wheel_spokes',
    accentHex: CATEGORY_ACCENT_HEX.auto_garage,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.auto_garage),
    primaryHueIndex: 0,
    ringCount: 14,
  },
  real_estate: {
    key: 'cat_real_estate',
    family: 'nested_contours',
    generator: 'tunnel',
    motif: 'arch_frame',
    accentHex: CATEGORY_ACCENT_HEX.real_estate,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.real_estate),
    primaryHueIndex: 1,
    ringCount: 14,
  },
  manufacturing_production: {
    key: 'cat_manufacturing_production',
    family: 'stacks',
    generator: 'ripple',
    motif: 'press_layers',
    accentHex: CATEGORY_ACCENT_HEX.manufacturing_production,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.manufacturing_production),
    primaryHueIndex: 3,
    ringCount: 12,
  },
  legal_accounting: {
    key: 'cat_legal_accounting',
    family: 'nested_contours',
    generator: 'emit',
    motif: 'balance_shield',
    accentHex: CATEGORY_ACCENT_HEX.legal_accounting,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.legal_accounting),
    primaryHueIndex: 4,
    ringCount: 12,
  },
  logistics_delivery: {
    key: 'cat_logistics_delivery',
    family: 'radial',
    generator: 'emit',
    motif: 'compass_hub',
    accentHex: CATEGORY_ACCENT_HEX.logistics_delivery,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.logistics_delivery),
    primaryHueIndex: 3,
    ringCount: 14,
  },
  construction_contractor: {
    key: 'cat_construction_contractor',
    family: 'stacks',
    generator: 'emit',
    motif: 'beam_strata',
    accentHex: CATEGORY_ACCENT_HEX.construction_contractor,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.construction_contractor),
    primaryHueIndex: 0,
    ringCount: 12,
  },
  agriculture_farming: {
    key: 'cat_agriculture_farming',
    family: 'petals',
    generator: 'emit',
    motif: 'wheat_ear',
    accentHex: CATEGORY_ACCENT_HEX.agriculture_farming,
    palette: buildCategoryPalette(CATEGORY_ACCENT_HEX.agriculture_farming),
    primaryHueIndex: 2,
    ringCount: 12,
  },
};

export const TOUR_EMBLEM_SPECS: Record<string, EmblemVisualSpec> = {
  welcome: {
    key: 'welcome',
    family: 'radial',
    generator: 'orbit',
    motif: 'gyro_rings',
    accentHex: '#F26B43',
    palette: buildCategoryPalette('#F26B43'),
    primaryHueIndex: 0,
    ringCount: 14,
  },
  menu: {
    key: 'menu',
    family: 'stacks',
    generator: 'tunnel',
    motif: 'menu_rails',
    accentHex: '#EB8834',
    palette: buildCategoryPalette('#EB8834'),
    primaryHueIndex: 1,
    ringCount: 12,
  },
  sidebar_pin: {
    key: 'sidebar_pin',
    family: 'radial',
    generator: 'orbit',
    motif: 'sidebar_pin',
    accentHex: '#F29332',
    palette: buildCategoryPalette('#F29332'),
    primaryHueIndex: 1,
    ringCount: 12,
  },
  switcher: {
    key: 'switcher',
    family: 'stacks',
    generator: 'orbit',
    motif: 'switcher_branches',
    accentHex: '#4A9EE6',
    palette: buildCategoryPalette('#4A9EE6'),
    primaryHueIndex: 3,
    ringCount: 12,
  },
  search: {
    key: 'search',
    family: 'radial',
    generator: 'emit',
    motif: 'search_lens',
    accentHex: '#5CC279',
    palette: buildCategoryPalette('#5CC279'),
    primaryHueIndex: 2,
    ringCount: 12,
  },
  tools: {
    key: 'tools',
    family: 'radial',
    generator: 'ripple',
    motif: 'config_gears',
    accentHex: '#9D71DC',
    palette: buildCategoryPalette('#9D71DC'),
    primaryHueIndex: 4,
    ringCount: 12,
  },
  home_actions: {
    key: 'home_actions',
    family: 'petals',
    generator: 'emit',
    motif: 'lotus_bloom',
    accentHex: '#F26B43',
    palette: buildCategoryPalette('#F26B43'),
    primaryHueIndex: 0,
    ringCount: 12,
  },
  website: {
    key: 'website',
    family: 'radial',
    generator: 'orbit',
    motif: 'website_globe',
    accentHex: '#3AB6D1',
    palette: buildCategoryPalette('#3AB6D1'),
    primaryHueIndex: 3,
    ringCount: 12,
  },
  settings_language_theme: {
    key: 'settings_language_theme',
    family: 'petals',
    generator: 'emit',
    motif: 'language_theme',
    accentHex: '#3AB6D1',
    palette: buildCategoryPalette('#3AB6D1'),
    primaryHueIndex: 3,
    ringCount: 12,
  },
  settings_focus_mode: {
    key: 'settings_focus_mode',
    family: 'nested_contours',
    generator: 'tunnel',
    motif: 'focus_frame',
    accentHex: '#7CC86E',
    palette: buildCategoryPalette('#7CC86E'),
    primaryHueIndex: 2,
    ringCount: 12,
  },
  settings_motion: {
    key: 'settings_motion',
    family: 'stacks',
    generator: 'ripple',
    motif: 'preferences_sliders',
    accentHex: '#5A9BE8',
    palette: buildCategoryPalette('#5A9BE8'),
    primaryHueIndex: 3,
    ringCount: 12,
  },
  settings_notifications: {
    key: 'settings_notifications',
    family: 'petals',
    generator: 'ripple',
    motif: 'notifications_bell',
    accentHex: '#E8A838',
    palette: buildCategoryPalette('#E8A838'),
    primaryHueIndex: 1,
    ringCount: 12,
  },
  settings: {
    key: 'settings',
    family: 'nested_contours',
    generator: 'emit',
    motif: 'config_gears',
    accentHex: '#C76CE0',
    palette: buildCategoryPalette('#C76CE0'),
    primaryHueIndex: 4,
    ringCount: 12,
  },
  done: {
    key: 'done',
    family: 'nested_contours',
    generator: 'orbit',
    motif: 'diamond_portal',
    accentHex: '#5CC279',
    palette: buildCategoryPalette('#5CC279'),
    primaryHueIndex: 2,
    ringCount: 14,
  },
  end: {
    key: 'end',
    family: 'nested_contours',
    generator: 'emit',
    motif: 'diamond_portal',
    accentHex: '#F2B632',
    palette: buildCategoryPalette('#F2B632'),
    primaryHueIndex: 1,
    ringCount: 14,
  },
};

function inferMissionMotif(
  emblemKey: string,
  baseMotif: EmblemMotif
): EmblemMotif {
  const k = emblemKey.toLowerCase();
  if (k.includes('website')) return 'website_globe';
  if (k.includes('motion') || k.includes('pref')) return 'preferences_sliders';
  if (k.includes('notif')) return 'notifications_bell';
  if (k.includes('finance') || k.includes('payout') || k.includes('deposit') || k.includes('invoice') || k.includes('fee') || k.includes('treasury') || k.includes('situation') || k.includes('receipt')) {
    return 'finance_ledger';
  }
  if (k.includes('member') || k.includes('client') || k.includes('staff') || k.includes('student') || k.includes('renter') || k.includes('patient') || k.includes('worker') || k.includes('directory')) {
    return 'clients_nodes';
  }
  if (k.includes('schedul') || k.includes('agenda') || k.includes('hearing') || k.includes('timer')) {
    return 'dial_clock';
  }
  if (k.includes('scan') || k.includes('search')) {
    return 'search_lens';
  }
  return baseMotif;
}

export function resolveEmblemSpec(
  emblemKey: string,
  category?: BusinessCategory
): EmblemVisualSpec {
  if (emblemKey in TOUR_EMBLEM_SPECS) {
    return TOUR_EMBLEM_SPECS[emblemKey];
  }
  if (category && category in CATEGORY_EMBLEM_SPECS) {
    const base = CATEGORY_EMBLEM_SPECS[category];
    if (emblemKey.startsWith('cat_')) {
      return base;
    }
    const generators: EmblemGenerator[] = ['emit', 'tunnel', 'orbit', 'ripple'];
    let hash = 0;
    for (let i = 0; i < emblemKey.length; i++) {
      hash = (hash * 31 + emblemKey.charCodeAt(i)) >>> 0;
    }
    return {
      ...base,
      key: emblemKey,
      motif: inferMissionMotif(emblemKey, base.motif),
      generator: generators[hash % generators.length],
    };
  }
  return TOUR_EMBLEM_SPECS.welcome;
}
