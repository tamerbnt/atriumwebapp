import type { BusinessCategory } from '../../types/index';
import type { EmblemFamily, EmblemGenerator } from '../guideTypes';

export const V7_SPECTRUM_HUES = [
  '#E8473F', // Red-Orange
  '#F2A734', // Amber-Gold
  '#83C874', // Meadow Green
  '#4697D1', // Cerulean Blue
  '#B45AC2', // Violet
] as const;

export const V7_DARK_GROUND = '#0E0B0A';
export const V7_WARM_IVORY = '#F6EFE8';
export const V7_CORE_CREAM = '#FFE9A8';

export interface EmblemVisualSpec {
  key: string;
  family: EmblemFamily;
  generator: EmblemGenerator;
  /** Distinct silhouette sub-motif inside the family */
  motif:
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
    | 'beam_strata';
  primaryHueIndex: number;
  ringCount: number;
}

export const CATEGORY_EMBLEM_SPECS: Record<BusinessCategory, EmblemVisualSpec> = {
  membership_session: {
    key: 'cat_membership_session',
    family: 'radial',
    generator: 'ripple',
    motif: 'gyro_rings',
    primaryHueIndex: 0,
    ringCount: 16,
  },
  appointment_service: {
    key: 'cat_appointment_service',
    family: 'petals',
    generator: 'orbit',
    motif: 'lotus_bloom',
    primaryHueIndex: 4,
    ringCount: 14,
  },
  pos_inventory: {
    key: 'cat_pos_inventory',
    family: 'stacks',
    generator: 'emit',
    motif: 'plate_stack',
    primaryHueIndex: 1,
    ringCount: 14,
  },
  project_milestone: {
    key: 'cat_project_milestone',
    family: 'nested_contours',
    generator: 'tunnel',
    motif: 'diamond_portal',
    primaryHueIndex: 3,
    ringCount: 18,
  },
  rental_booking: {
    key: 'cat_rental_booking',
    family: 'radial',
    generator: 'orbit',
    motif: 'dial_clock',
    primaryHueIndex: 1,
    ringCount: 14,
  },
  education_cohort: {
    key: 'cat_education_cohort',
    family: 'petals',
    generator: 'emit',
    motif: 'crown_leaf',
    primaryHueIndex: 2,
    ringCount: 14,
  },
  freelance_solo: {
    key: 'cat_freelance_solo',
    family: 'nested_contours',
    generator: 'orbit',
    motif: 'ribbon_loop',
    primaryHueIndex: 3,
    ringCount: 16,
  },
  trading_commercial: {
    key: 'cat_trading_commercial',
    family: 'stacks',
    generator: 'tunnel',
    motif: 'crate_tiers',
    primaryHueIndex: 1,
    ringCount: 18,
  },
  medical_clinic: {
    key: 'cat_medical_clinic',
    family: 'petals',
    generator: 'ripple',
    motif: 'vital_flower',
    primaryHueIndex: 2,
    ringCount: 16,
  },
  auto_garage: {
    key: 'cat_auto_garage',
    family: 'radial',
    generator: 'tunnel',
    motif: 'wheel_spokes',
    primaryHueIndex: 0,
    ringCount: 20,
  },
  real_estate: {
    key: 'cat_real_estate',
    family: 'nested_contours',
    generator: 'tunnel',
    motif: 'arch_frame',
    primaryHueIndex: 1,
    ringCount: 18,
  },
  manufacturing_production: {
    key: 'cat_manufacturing_production',
    family: 'stacks',
    generator: 'ripple',
    motif: 'press_layers',
    primaryHueIndex: 3,
    ringCount: 16,
  },
  legal_accounting: {
    key: 'cat_legal_accounting',
    family: 'nested_contours',
    generator: 'emit',
    motif: 'balance_shield',
    primaryHueIndex: 4,
    ringCount: 16,
  },
  logistics_delivery: {
    key: 'cat_logistics_delivery',
    family: 'radial',
    generator: 'emit',
    motif: 'compass_hub',
    primaryHueIndex: 3,
    ringCount: 16,
  },
  construction_contractor: {
    key: 'cat_construction_contractor',
    family: 'stacks',
    generator: 'emit',
    motif: 'beam_strata',
    primaryHueIndex: 0,
    ringCount: 14,
  },
  agriculture_farming: {
    key: 'cat_agriculture_farming',
    family: 'petals',
    generator: 'emit',
    motif: 'wheat_ear',
    primaryHueIndex: 2,
    ringCount: 14,
  },
};

export const TOUR_EMBLEM_SPECS: Record<string, EmblemVisualSpec> = {
  welcome: {
    key: 'welcome',
    family: 'radial',
    generator: 'orbit',
    motif: 'gyro_rings',
    primaryHueIndex: 0,
    ringCount: 18,
  },
  menu: {
    key: 'menu',
    family: 'nested_contours',
    generator: 'tunnel',
    motif: 'arch_frame',
    primaryHueIndex: 1,
    ringCount: 18,
  },
  switcher: {
    key: 'switcher',
    family: 'stacks',
    generator: 'orbit',
    motif: 'crate_tiers',
    primaryHueIndex: 3,
    ringCount: 14,
  },
  search: {
    key: 'search',
    family: 'radial',
    generator: 'emit',
    motif: 'compass_hub',
    primaryHueIndex: 2,
    ringCount: 16,
  },
  tools: {
    key: 'tools',
    family: 'radial',
    generator: 'ripple',
    motif: 'dial_clock',
    primaryHueIndex: 4,
    ringCount: 16,
  },
  home_actions: {
    key: 'home_actions',
    family: 'petals',
    generator: 'emit',
    motif: 'lotus_bloom',
    primaryHueIndex: 0,
    ringCount: 14,
  },
  settings: {
    key: 'settings',
    family: 'nested_contours',
    generator: 'ripple',
    motif: 'balance_shield',
    primaryHueIndex: 3,
    ringCount: 16,
  },
  done: {
    key: 'done',
    family: 'nested_contours',
    generator: 'orbit',
    motif: 'diamond_portal',
    primaryHueIndex: 2,
    ringCount: 18,
  },
  end: {
    key: 'end',
    family: 'nested_contours',
    generator: 'emit',
    motif: 'diamond_portal',
    primaryHueIndex: 1,
    ringCount: 20,
  },
};

export function resolveEmblemSpec(
  emblemKey: string,
  category?: BusinessCategory
): EmblemVisualSpec {
  if (emblemKey in TOUR_EMBLEM_SPECS) {
    return TOUR_EMBLEM_SPECS[emblemKey];
  }
  if (category && category in CATEGORY_EMBLEM_SPECS) {
    const base = CATEGORY_EMBLEM_SPECS[category];
    // Deterministic subtle generator cycling across distinct modules of the same category
    const generators: EmblemGenerator[] = ['emit', 'tunnel', 'orbit', 'ripple'];
    let hash = 0;
    for (let i = 0; i < emblemKey.length; i++) {
      hash = (hash * 31 + emblemKey.charCodeAt(i)) >>> 0;
    }
    return {
      ...base,
      key: emblemKey,
      generator: emblemKey.startsWith('cat_') ? base.generator : generators[hash % generators.length],
    };
  }
  return TOUR_EMBLEM_SPECS.welcome;
}
