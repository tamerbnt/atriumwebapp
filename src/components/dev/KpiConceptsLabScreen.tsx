import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Check,
  EyeOff,
  Layers,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { setScreenAction as setScreen } from '../../services/store';
import {
  CONCEPT_DATASETS,
  type ConceptDatasetKey,
  type MaskStyle,
} from './kpiConcepts/conceptData';
import { ConceptDropdownPopover } from './kpiConcepts/ConceptDropdownPopover';
import { ConceptAccordionPeek } from './kpiConcepts/ConceptAccordionPeek';
import { ConceptInlineFilterDeck } from './kpiConcepts/ConceptInlineFilterDeck';
import { SPRING_SNAPPY } from './kpiConcepts/sharedPrimitives';

type ConceptId = 'c1' | 'c2' | 'c3';
type FocusFilter = 'all' | ConceptId;

interface ConceptMeta {
  id: ConceptId;
  num: string;
  title: string;
  subtitle: string;
  meta: string;
  strengths: string[];
  heightSaved: string;
  clicksToReveal: string;
  privacyMode: string;
  filterClarity: string;
  mobileFit: string;
}

const CONCEPTS: ConceptMeta[] = [
  {
    id: 'c1',
    num: '01',
    title: 'Dropdown flottant dans l’en-tête',
    subtitle:
      'Les 3 cartes disparaissent entièrement derrière un bouton « Indicateurs ». Au clic, un panneau surélevé flotte par-dessus la table sans aucun saut de mise en page.',
    meta: 'Gain vertical +210px · Zéro layout shift · Masquage individuel par carte',
    strengths: [
      'Garde la table immédiatement visible dès l’ouverture de l’écran.',
      'Rappel visuel du filtre actif à côté du bouton même panneau fermé.',
      'Idéal pour les écrans partagés en réunion ou devant un client.',
    ],
    heightSaved: '~210 px (100%)',
    clicksToReveal: '1 clic + œil par carte',
    privacyMode: 'Très élevé (masqué par défaut)',
    filterClarity: 'Élevé (chip de filtre persistant)',
    mobileFit: 'Excellent (bottom/top sheet)',
  },
  {
    id: 'c2',
    num: '02',
    title: 'Bandeau accordéon avec aperçu au survol',
    subtitle:
      'Une fine barre horizontale conserve les 3 intitulés lisibles avec valeurs masquées. Le survol révèle uniquement le chiffre pointé ; le clic déplie les 3 cartes en cascade.',
    meta: 'Gain vertical ~158px · Hover-to-peek instantané · Animation en cascade',
    strengths: [
      'On sait toujours quels KPIs existent sans ouvrir de menu.',
      'Aperçu ultra-rapide d’une valeur au survol sans exposer les autres.',
      'Transition fluide vers la grille complète Atrium que vous connaissez déjà.',
    ],
    heightSaved: '~158 px (75%)',
    clicksToReveal: 'Survol = peek · 1 clic = grille',
    privacyMode: 'Élevé (flou sélectif au survol)',
    filterClarity: 'Très élevé (filtrage direct 1 clic)',
    mobileFit: 'Bon (3 segments empilés)',
  },
  {
    id: 'c3',
    num: '03',
    title: 'Barre de filtres intégrée & deck épinglable',
    subtitle:
      'Les KPIs fusionnent directement dans la barre d’outils de la table avec mini-cartes flottantes au survol, sparklines et un deck épinglable (raccourci Alt+K).',
    meta: 'Gain vertical +210px · Raccourci Alt+K · Mode présentation verrouillable',
    strengths: [
      'Aucune ligne supplémentaire au-dessus de la table.',
      'Les utilisateurs avancés peuvent épingler le deck ou utiliser Alt+K.',
      'Verrou « Mode présentation » pour masquer tous les montants en 1 clic.',
    ],
    heightSaved: '~210 px (100%)',
    clicksToReveal: 'Survol = aperçu · Alt+K = deck',
    privacyMode: 'Maximum (verrou présentation)',
    filterClarity: 'Maximum (indicateur glissant)',
    mobileFit: 'Moyen (barre scrollable)',
  },
];

export const KpiConceptsLabScreen: React.FC = () => {
  const [datasetKey, setDatasetKey] = useState<ConceptDatasetKey>('clients');
  const [maskStyle, setMaskStyle] = useState<MaskStyle>('blur');
  const [focus, setFocus] = useState<FocusFilter>('all');
  const [selectedFavorite, setSelectedFavorite] = useState<ConceptId | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const dataset = CONCEPT_DATASETS[datasetKey];

  const handleReset = () => {
    setResetSignal((n) => n + 1);
  };

  const visibleConcepts =
    focus === 'all' ? CONCEPTS : CONCEPTS.filter((c) => c.id === focus);

  const renderConceptDemo = (id: ConceptId) => {
    if (id === 'c1') {
      return (
        <ConceptDropdownPopover
          dataset={dataset}
          maskStyle={maskStyle}
          resetSignal={resetSignal}
        />
      );
    }
    if (id === 'c2') {
      return (
        <ConceptAccordionPeek
          dataset={dataset}
          maskStyle={maskStyle}
          resetSignal={resetSignal}
        />
      );
    }
    return (
      <ConceptInlineFilterDeck
        dataset={dataset}
        maskStyle={maskStyle}
        resetSignal={resetSignal}
      />
    );
  };

  return (
    <div className="min-h-full w-full flex flex-col gap-6 pb-10 px-1 sm:px-2">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setScreen('clients')}
            className="w-10 h-10 rounded-[12px] bg-[var(--pod)] border border-[var(--line)] flex items-center justify-center text-[var(--text-2)] hover:text-[var(--ink)] hover:border-[var(--muted)]/50 transition-colors cursor-pointer shrink-0"
            title="Retour à l'écran Clients"
            aria-label="Retour à l'écran Clients"
          >
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="t-page text-[var(--ink)] leading-none">
                CONCEPTS KPI
              </h1>
              <span className="t-cap font-semibold text-[var(--brand-text)]">
                Mode Dev · Exploration UX
              </span>
            </div>
            <p className="t-small text-[var(--text-2)] mt-1 max-w-2xl">
              Testez les trois approches en direct — survolez, révélez ou masquez les chiffres, cliquez une carte pour filtrer la table, puis sélectionnez le concept à déployer partout.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="h-9 px-3.5 rounded-[10px] bg-[var(--pod)] border border-[var(--line)] hover:border-[var(--muted)]/50 inline-flex items-center gap-2 t-small font-semibold text-[var(--ink)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
          <span>Réinitialiser les démos</span>
        </button>
      </div>

      {/* Interactive Global Lab Control Bar */}
      <div className="rounded-[20px] bg-[var(--pod)] border border-[var(--line)] p-3 flex flex-wrap items-center justify-between gap-3">
        {/* Dataset switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="t-cap text-[var(--text-3)] px-1 whitespace-nowrap">Écran simulé</span>
          <div className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[var(--app)] border border-[var(--line)]">
            {(
              [
                { key: 'clients', label: 'Clients' },
                { key: 'finance', label: 'Finances' },
                { key: 'projects', label: 'Projets' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setDatasetKey(opt.key)}
                className={`relative px-3 h-7 rounded-[8px] t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  datasetKey === opt.key
                    ? 'text-[var(--on-pri)]'
                    : 'text-[var(--text-2)] hover:text-[var(--ink)]'
                }`}
              >
                {datasetKey === opt.key && (
                  <motion.span
                    layoutId="lab-dataset-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-[8px] bg-[var(--pri)]"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Mask Style switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="t-cap text-[var(--text-3)] px-1 whitespace-nowrap inline-flex items-center gap-1">
            <EyeOff size={12} strokeWidth={2} aria-hidden="true" />
            Masquage
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[var(--app)] border border-[var(--line)]">
            {(
              [
                { key: 'blur', label: 'Flou verre' },
                { key: 'dots', label: 'Pointillés ••••' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMaskStyle(opt.key)}
                className={`relative px-3 h-7 rounded-[8px] t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  maskStyle === opt.key
                    ? 'text-[var(--ink)]'
                    : 'text-[var(--text-2)] hover:text-[var(--ink)]'
                }`}
              >
                {maskStyle === opt.key && (
                  <motion.span
                    layoutId="lab-mask-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-[8px] bg-[var(--card)] border border-[var(--line)]"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Focus View switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="t-cap text-[var(--text-3)] px-1 whitespace-nowrap inline-flex items-center gap-1">
            <Layers size={12} strokeWidth={2} aria-hidden="true" />
            Affichage
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[var(--app)] border border-[var(--line)]">
            {(
              [
                { key: 'all', label: 'Tous (3)' },
                { key: 'c1', label: '01' },
                { key: 'c2', label: '02' },
                { key: 'c3', label: '03' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFocus(opt.key)}
                className={`relative px-2.5 h-7 rounded-[8px] t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  focus === opt.key
                    ? 'text-[var(--ink)]'
                    : 'text-[var(--text-2)] hover:text-[var(--ink)]'
                }`}
              >
                {focus === opt.key && (
                  <motion.span
                    layoutId="lab-focus-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-[8px] bg-[var(--card)] border border-[var(--line)]"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Concepts Showcase */}
      <div className="flex flex-col gap-6">
        <AnimatePresence mode="popLayout">
          {visibleConcepts.map((concept) => {
            const isChosen = selectedFavorite === concept.id;
            return (
              <motion.section
                key={concept.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={SPRING_SNAPPY}
                className={`rounded-[28px] border bg-[var(--panel)] p-4 sm:p-6 flex flex-col gap-5 transition-colors ${
                  isChosen
                    ? 'border-[var(--pri)]/75 shadow-[0_0_0_1px_var(--pri)]'
                    : 'border-[var(--line)]'
                }`}
              >
                {/* Concept Editorial Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
                  <div className="flex flex-col gap-1.5 min-w-0 max-w-3xl">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-[family-name:var(--font-display)] text-[22px] font-bold text-[var(--brand-text)] tabular-nums leading-none">
                        {concept.num}.
                      </span>
                      <h2 className="t-dialog font-semibold text-[var(--ink)]">
                        {concept.title}
                      </h2>
                      {isChosen && (
                        <span className="inline-flex items-center gap-1 t-cap font-semibold text-[var(--ok-fg)]">
                          <Check size={13} strokeWidth={2.6} />
                          Retenu pour déploiement
                        </span>
                      )}
                    </div>
                    <p className="t-small text-[var(--text-2)] leading-relaxed">
                      {concept.subtitle}
                    </p>
                    <p className="t-cap text-[var(--text-3)] mt-0.5">{concept.meta}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFocus(focus === concept.id ? 'all' : concept.id)}
                      className="h-9 px-3 rounded-[10px] bg-[var(--pod)] border border-[var(--line)] hover:border-[var(--muted)]/50 t-cap font-semibold text-[var(--text-2)] hover:text-[var(--ink)] cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {focus === concept.id ? 'Voir les 3' : 'Isoler'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFavorite((prev) => (prev === concept.id ? null : concept.id))
                      }
                      className={`h-9 px-3.5 rounded-[10px] border inline-flex items-center gap-1.5 t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        isChosen
                          ? 'bg-[var(--ok-bg)] border-[var(--ok-fg)]/60 text-[var(--ok-fg)]'
                          : 'bg-[var(--pri)] border-transparent text-[var(--on-pri)] hover:bg-[var(--pri-h)]'
                      }`}
                    >
                      {isChosen ? (
                        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                      ) : (
                        <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
                      )}
                      <span>{isChosen ? 'Concept sélectionné' : 'Préférer ce concept'}</span>
                    </button>
                  </div>
                </div>

                {/* Live Interactive Prototype Stage */}
                <div className="rounded-[22px] bg-[var(--app)] border border-[var(--line)] p-3.5 sm:p-5">
                  {renderConceptDemo(concept.id)}
                </div>

                {/* Quiet Strengths Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  {concept.strengths.map((point, idx) => (
                    <div key={idx} className="flex items-start gap-2 t-cap text-[var(--text-2)]">
                      <span className="font-semibold text-[var(--brand-text)] tabular-nums shrink-0">
                        0{idx + 1}
                      </span>
                      <span className="leading-relaxed">{point}</span>
                    </div>
                  ))}
                </div>
              </motion.section>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Decision Matrix */}
      <section className="rounded-[24px] bg-[var(--panel)] border border-[var(--line)] p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="t-dialog font-semibold text-[var(--ink)]">
              Comparatif rapide
            </h2>
            <p className="t-cap text-[var(--text-3)] mt-0.5">
              Critères clés pour choisir le modèle unique à appliquer à tous les écrans utilisant ScreenKpiBanner.
            </p>
          </div>
          {selectedFavorite && (
            <div className="t-small font-semibold text-[var(--ok-fg)] inline-flex items-center gap-1.5">
              <Check size={15} strokeWidth={2.5} />
              <span>
                Choix actuel : Concept{' '}
                {CONCEPTS.find((c) => c.id === selectedFavorite)?.num}
              </span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[var(--line)] t-cap text-[var(--text-3)]">
                <th className="py-2.5 pr-4 font-medium">Critère</th>
                {CONCEPTS.map((c) => (
                  <th
                    key={c.id}
                    className={`py-2.5 px-3 font-semibold ${
                      selectedFavorite === c.id ? 'text-[var(--brand-text)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {c.num}. {c.title.split(' ')[0]} {c.title.split(' ')[1]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="t-small">
              {(
                [
                  { label: 'Hauteur libérée', field: 'heightSaved' },
                  { label: 'Accès aux valeurs', field: 'clicksToReveal' },
                  { label: 'Confidentialité écran', field: 'privacyMode' },
                  { label: 'Lisibilité du filtre actif', field: 'filterClarity' },
                  { label: 'Ergonomie mobile', field: 'mobileFit' },
                ] as const
              ).map((row) => (
                <tr key={row.field} className="border-b border-[var(--line)]/70 last:border-b-0">
                  <td className="py-3 pr-4 text-[var(--text-2)] font-medium">{row.label}</td>
                  {CONCEPTS.map((c) => (
                    <td
                      key={c.id}
                      className={`py-3 px-3 tabular-nums ${
                        selectedFavorite === c.id
                          ? 'text-[var(--ink)] font-semibold'
                          : 'text-[var(--text-2)]'
                      }`}
                    >
                      {c[row.field]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default KpiConceptsLabScreen;
