export type ConceptDatasetKey = 'clients' | 'finance' | 'projects';
export type MaskStyle = 'blur' | 'dots';
export type KpiFilterState = 'all' | 'primary' | 'secondary';

export interface PreviewRow {
  id: string;
  initials: string;
  avatarColor: string;
  name: string;
  sub: string;
  formula: string;
  statusLabel: string;
  statusKind: 'primary' | 'secondary';
  metricPrimary: string;
  metricSecondary: string;
  pole: string;
}

export interface KpiCardMetric {
  label: string;
  badgeText: string;
  value: number;
  displayValue: string;
  sparkline: number[];
  deltaText: string;
  filterKey: 'primary' | 'secondary';
}

export interface DarkHeroMetric {
  label: string;
  badgeText: string;
  value: number;
  displayValue: string;
  caption: string;
  sparkline: number[];
  deltaText: string;
}

export interface ConceptDataset {
  key: ConceptDatasetKey;
  screenTitle: string;
  bannerHeading: string;
  primaryButtonLabel: string;
  collectionTitle: string;
  columns: [string, string, string, string, string];
  primary: KpiCardMetric;
  secondary: KpiCardMetric;
  dark: DarkHeroMetric;
  rows: PreviewRow[];
}

export const CONCEPT_DATASETS: Record<ConceptDatasetKey, ConceptDataset> = {
  clients: {
    key: 'clients',
    screenTitle: 'CLIENTS',
    bannerHeading: 'Clients Agence · CRM & Fidélisation',
    primaryButtonLabel: 'Nouveau Annonceur',
    collectionTitle: 'Clients Agence',
    columns: ['Annonceur / Compte', 'Formule', 'Santé RFM', 'Retainer Mensuel', 'Pôle'],
    primary: {
      label: 'Annonceurs actifs',
      badgeText: '↗ 1 VIP',
      value: 4,
      displayValue: '4',
      sparkline: [2, 2, 3, 3, 3, 4, 4],
      deltaText: '+1 ce trimestre',
      filterKey: 'primary',
    },
    secondary: {
      label: 'BAT & Relances',
      badgeText: '2 Action requise',
      value: 2,
      displayValue: '2',
      sparkline: [4, 3, 5, 3, 2, 3, 2],
      deltaText: '-2 vs sem. dern.',
      filterKey: 'secondary',
    },
    dark: {
      label: 'MRR Retainers Agence',
      badgeText: '+4 clients agence',
      value: 770000,
      displayValue: '+770 000 DZD',
      caption: 'Synchronisé CRM 360° & Smart Pass',
      sparkline: [480, 520, 590, 610, 680, 740, 770],
      deltaText: '+14.2% sur 30j',
    },
    rows: [
      {
        id: 'c1',
        initials: 'AM',
        avatarColor: '#E86A42',
        name: 'ATM Mobilis SPA',
        sub: '+213 21 91 45 00',
        formula: 'Contrats Retainer',
        statusLabel: 'Promoteur (80)',
        statusKind: 'primary',
        metricPrimary: '450,000 DZD/mois',
        metricSecondary: '1 projet(s) · Samira B.',
        pole: 'Siège Principal',
      },
      {
        id: 'c2',
        initials: 'CV',
        avatarColor: '#2E9E72',
        name: 'Cevital Agro-Industrie',
        sub: '+213 34 21 18 90',
        formula: 'Contrats Retainer',
        statusLabel: 'BAT en attente',
        statusKind: 'secondary',
        metricPrimary: '210,000 DZD/mois',
        metricSecondary: '3 projet(s) · Karim M.',
        pole: 'Pôle Digital',
      },
      {
        id: 'c3',
        initials: 'YA',
        avatarColor: '#4B7CE6',
        name: 'Yassir Mobility DZ',
        sub: '+213 55 40 22 10',
        formula: 'Grand Compte',
        statusLabel: 'VIP Actif (92)',
        statusKind: 'primary',
        metricPrimary: '110,000 DZD/mois',
        metricSecondary: '2 projet(s) · Lina H.',
        pole: 'Studio Créa',
      },
      {
        id: 'c4',
        initials: 'SO',
        avatarColor: '#C98A2E',
        name: 'Sonalgaz Énergies',
        sub: '+213 21 72 80 14',
        formula: 'Au Projet',
        statusLabel: 'Relance J+5',
        statusKind: 'secondary',
        metricPrimary: 'Au projet',
        metricSecondary: '1 projet(s) · Yacine K.',
        pole: 'Print & Édition',
      },
    ],
  },
  finance: {
    key: 'finance',
    screenTitle: 'FINANCES',
    bannerHeading: 'Trésorerie Agence · Encaissements & Soldes',
    primaryButtonLabel: 'Nouvelle Facture',
    collectionTitle: 'Factures & Règlements',
    columns: ['Client / Facture', 'Mode', 'Statut', 'Montant TTC', 'Échéance'],
    primary: {
      label: 'Factures encaissées',
      badgeText: '↗ 94% à temps',
      value: 18,
      displayValue: '18',
      sparkline: [9, 12, 11, 14, 15, 17, 18],
      deltaText: '+3 cette semaine',
      filterKey: 'primary',
    },
    secondary: {
      label: 'Impayés & Relances',
      badgeText: '3 En retard',
      value: 3,
      displayValue: '3',
      sparkline: [5, 4, 6, 4, 4, 3, 3],
      deltaText: '1 échéance > 30j',
      filterKey: 'secondary',
    },
    dark: {
      label: 'Solde Net Trésorerie',
      badgeText: '+21 écritures',
      value: 4280000,
      displayValue: '+4 280 000 DZD',
      caption: 'Rapproché Banque BEA & Caisse',
      sparkline: [2900, 3150, 3400, 3380, 3790, 4050, 4280],
      deltaText: '+18.4% ce mois',
    },
    rows: [
      {
        id: 'f1',
        initials: 'F1',
        avatarColor: '#2E9E72',
        name: 'FAC-2026-084 · Mobilis',
        sub: 'Virement bancaire',
        formula: 'Retainer Q4',
        statusLabel: 'Encaissée',
        statusKind: 'primary',
        metricPrimary: '450,000 DZD',
        metricSecondary: 'Reçue le 08/12',
        pole: 'BEA Alger',
      },
      {
        id: 'f2',
        initials: 'F2',
        avatarColor: '#E86A42',
        name: 'FAC-2026-081 · Cevital',
        sub: 'Chèque certifié',
        formula: 'Campagne Print',
        statusLabel: 'Échue J+12',
        statusKind: 'secondary',
        metricPrimary: '320,000 DZD',
        metricSecondary: 'Relance envoyée',
        pole: 'Comptabilité',
      },
      {
        id: 'f3',
        initials: 'F3',
        avatarColor: '#2E9E72',
        name: 'FAC-2026-086 · Yassir',
        sub: 'Virement CIB',
        formula: 'Social Ads',
        statusLabel: 'Encaissée',
        statusKind: 'primary',
        metricPrimary: '185,000 DZD',
        metricSecondary: 'Reçue le 12/12',
        pole: 'Pôle Digital',
      },
      {
        id: 'f4',
        initials: 'F4',
        avatarColor: '#C98A2E',
        name: 'FAC-2026-079 · Sonalgaz',
        sub: 'Bon de commande',
        formula: 'Rapport Annuel',
        statusLabel: 'En attente',
        statusKind: 'secondary',
        metricPrimary: '610,000 DZD',
        metricSecondary: 'Échéance 22/12',
        pole: 'Siège Principal',
      },
    ],
  },
  projects: {
    key: 'projects',
    screenTitle: 'PROJETS',
    bannerHeading: 'Production Studio · Livrables & BAT',
    primaryButtonLabel: 'Nouveau Projet',
    collectionTitle: 'Campagnes en cours',
    columns: ['Projet / Client', 'Discipline', 'Validation', 'Budget Alloué', 'Chef de Projet'],
    primary: {
      label: 'Projets sur rail',
      badgeText: '↗ 2 livrés',
      value: 7,
      displayValue: '7',
      sparkline: [4, 5, 5, 6, 6, 7, 7],
      deltaText: '100% dans les temps',
      filterKey: 'primary',
    },
    secondary: {
      label: 'BAT bloquants',
      badgeText: '2 Urgents',
      value: 2,
      displayValue: '2',
      sparkline: [3, 4, 3, 2, 3, 2, 2],
      deltaText: 'Validation client',
      filterKey: 'secondary',
    },
    dark: {
      label: 'Portefeuille Projets Actifs',
      badgeText: '+9 campagnes',
      value: 2950000,
      displayValue: '+2 950 000 DZD',
      caption: 'Consolidé Print, Digital & Events',
      sparkline: [1900, 2100, 2320, 2400, 2650, 2810, 2950],
      deltaText: '+9.8% trim.',
    },
    rows: [
      {
        id: 'p1',
        initials: 'MB',
        avatarColor: '#4B7CE6',
        name: 'Lancement 5G Mobilis',
        sub: 'ATM Mobilis SPA',
        formula: '360° & Event',
        statusLabel: 'En production',
        statusKind: 'primary',
        metricPrimary: '1,200,000 DZD',
        metricSecondary: 'Livraison 28/12',
        pole: 'Samira B.',
      },
      {
        id: 'p2',
        initials: 'CV',
        avatarColor: '#E86A42',
        name: 'Packaging Huile Elio',
        sub: 'Cevital Agro',
        formula: 'Print & Packaging',
        statusLabel: 'BAT V3 bloquant',
        statusKind: 'secondary',
        metricPrimary: '480,000 DZD',
        metricSecondary: 'Relecture presse',
        pole: 'Karim M.',
      },
      {
        id: 'p3',
        initials: 'YA',
        avatarColor: '#2E9E72',
        name: 'Campagne Hiver App',
        sub: 'Yassir Mobility',
        formula: 'Motion & Social',
        statusLabel: 'Validé',
        statusKind: 'primary',
        metricPrimary: '650,000 DZD',
        metricSecondary: 'Prêt diffusion',
        pole: 'Lina H.',
      },
      {
        id: 'p4',
        initials: 'SO',
        avatarColor: '#C98A2E',
        name: 'Rapport RSE 2026',
        sub: 'Sonalgaz Énergies',
        formula: 'Édition & Print',
        statusLabel: 'BAT client dû',
        statusKind: 'secondary',
        metricPrimary: '620,000 DZD',
        metricSecondary: 'Attente visa dir.',
        pole: 'Yacine K.',
      },
    ],
  },
};
