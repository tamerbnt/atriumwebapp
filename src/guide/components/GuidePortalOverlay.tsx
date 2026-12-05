import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Pointer } from 'lucide-react';
import {
  useAtriumSelector,
  shallowEqualObjects,
  selectCurrentBusinessFromState,
  setScreenAction,
  openSettingsTabAction,
  ActiveScreen,
} from '../../services/store';
import { useTranslation } from '../../utils/useTranslation';
import { getEffectiveUserRole, normalizeBusinessCategory } from '../../utils/staffRules';
import type { RolePermissionState } from '../../utils/routePermissions';
import { loadCategoryGuidePack } from '../categories';
import { SHARED_TOUR_STEPS, getGuideUiStrings } from '../tour/sharedTour';
import {
  assignSpotlightEdgesWithAsymmetry,
  clampNum,
  GuidePhysicsLoop,
  type GuideSpringBank,
} from '../guidePhysics';
import {
  buildScrimClipPath,
  computeGuideCardPlacement,
  computeSpotlightHole,
  DESKTOP_MODAL_WIDTH,
} from '../guidePlacement';
import { measureElementRectBox, resolveGuideTargetBounded } from '../targetResolver';
import {
  computeGuideProgress,
  filterMissionsForRole,
  guideController,
  useGuideSnapshot,
} from '../guideStore';
import type { CategoryGuidePack, GuideCardSide, RectBox } from '../guideTypes';
import { V7NativeEmblem } from '../emblems/V7NativeEmblem';
import { GuideAtriumMark, type GuideAtriumMarkHandle } from './GuideAtriumMark';

export interface GuidePortalOverlayProps {
  /** Guard preventing first-run auto-boot while login, intro, onboarding, or blocking modal is active */
  autoBootBlocked: boolean;
}

export const GuidePortalOverlay: React.FC<GuidePortalOverlayProps> = ({
  autoBootBlocked,
}) => {
  const { isRtl } = useTranslation();
  const snap = useGuideSnapshot();

  const {
    accountId,
    currentBusiness,
    currentUser,
    language,
    motionTier,
    rbacPermissions,
    activePmRole,
    activeGarageRole,
    activeRealEstateRole,
    activeManufacturingRole,
    activeLegalRole,
    activeLogisticsRole,
    activeContractorRole,
    activeAgriRole,
    activeMembershipRole,
    activeAppointmentRole,
    activePosRole,
    activeEducationRole,
    activeTradingRole,
    activeMedicalRole,
    activeRentalRole,
    activeFreelanceRole,
    activeScreen,
  } = useAtriumSelector(
    (s) => ({
      accountId: s.account?.id || null,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentUser: s.currentUser,
      language: s.language,
      motionTier: s.motionTier || 'full',
      rbacPermissions: s.rbacPermissions,
      activePmRole: s.activePmRole || 'direction',
      activeGarageRole: s.activeGarageRole || 'gerant',
      activeRealEstateRole: s.activeRealEstateRole || 'direction',
      activeManufacturingRole: s.activeManufacturingRole || 'gerant',
      activeLegalRole: s.activeLegalRole || 'avocat_associe',
      activeLogisticsRole: s.activeLogisticsRole || 'gerant',
      activeContractorRole: s.activeContractorRole || 'gerant',
      activeAgriRole: s.activeAgriRole || 'gerant',
      activeMembershipRole: s.activeMembershipRole || 'owner',
      activeAppointmentRole: s.activeAppointmentRole || 'owner',
      activePosRole: s.activePosRole || 'owner',
      activeEducationRole: s.activeEducationRole || 'owner',
      activeTradingRole: s.activeTradingRole || 'gerant',
      activeMedicalRole: s.activeMedicalRole || 'medecin_chef',
      activeRentalRole: s.activeRentalRole || 'owner',
      activeFreelanceRole: s.activeFreelanceRole || 'owner',
      activeScreen: s.activeScreen,
    }),
    shallowEqualObjects
  );

  const canonicalCategory = normalizeBusinessCategory(
    currentBusiness?.category
  ) as import('../../types/index').BusinessCategory;
  const permState: RolePermissionState = useMemo(
    () => ({
      currentUser,
      accountId,
      businessId: currentBusiness?.id,
      activePmRole,
      activeGarageRole,
      activeRealEstateRole,
      activeManufacturingRole,
      activeLegalRole,
      activeLogisticsRole,
      activeContractorRole,
      activeAgriRole,
      activeMembershipRole,
      activeAppointmentRole,
      activePosRole,
      activeEducationRole,
      activeTradingRole,
      activeMedicalRole,
      activeRentalRole,
      activeFreelanceRole,
      rbacMatrix: (rbacPermissions || []).filter(
        (r) => r.businessId === currentBusiness?.id && !r.deletedAt
      ),
    }),
    [
      currentUser,
      accountId,
      currentBusiness?.id,
      activePmRole,
      activeGarageRole,
      activeRealEstateRole,
      activeManufacturingRole,
      activeLegalRole,
      activeLogisticsRole,
      activeContractorRole,
      activeAgriRole,
      activeMembershipRole,
      activeAppointmentRole,
      activePosRole,
      activeEducationRole,
      activeTradingRole,
      activeMedicalRole,
      activeRentalRole,
      activeFreelanceRole,
      rbacPermissions,
    ]
  );

  const effectiveRole = getEffectiveUserRole(canonicalCategory, permState);
  const [categoryPack, setCategoryPack] = useState<CategoryGuidePack | null>(null);

  // Register navigation adapters once cleanly
  useEffect(() => {
    guideController.registerNavigationAdapters({
      navigateScreen: (screen) => setScreenAction(screen as ActiveScreen),
      openSettingsTab: (tab) => openSettingsTabAction(tab as any),
      ensureHome: () => {
        setScreenAction('home');
      },
    });
  }, []);

  // Load lazy category guide pack whenever category changes
  useEffect(() => {
    let alive = true;
    loadCategoryGuidePack(canonicalCategory).then((pack) => {
      if (!alive) return;
      setCategoryPack(pack);
    });
    return () => {
      alive = false;
    };
  }, [canonicalCategory]);

  // Filter role-permitted missions and update controller
  const roleMissions = useMemo(() => {
    if (!categoryPack) return [];
    return filterMissionsForRole(categoryPack.missions, canonicalCategory, permState);
  }, [categoryPack, canonicalCategory, permState]);

  useEffect(() => {
    guideController.setActiveMissions(roleMissions);
  }, [roleMissions]);

  // Sync context & trigger first-run guide only when safe
  useEffect(() => {
    if (!categoryPack) return;
    guideController.syncContext(
      {
        accountId,
        businessId: currentBusiness?.id,
        category: canonicalCategory,
        role: effectiveRole,
        language,
        permState,
      },
      !autoBootBlocked
    );
  }, [
    categoryPack,
    accountId,
    currentBusiness?.id,
    canonicalCategory,
    effectiveRole,
    language,
    permState,
    autoBootBlocked,
  ]);

  // DOM refs driven imperatively at 60/120fps without React state re-renders
  const scrimRef = useRef<HTMLDivElement | null>(null);
  const blockRef = useRef<HTMLDivElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const toastRef = useRef<HTMLDivElement | null>(null);
  const ctaRef = useRef<HTMLButtonElement | null>(null);
  const markRef = useRef<GuideAtriumMarkHandle | null>(null);
  const targetElRef = useRef<HTMLElement | null>(null);
  const activeSideRef = useRef<GuideCardSide>(null);
  const prevFocusableRef = useRef<HTMLElement | null>(null);
  const sheetPosRef = useRef<'center' | 'bottom' | 'top'>('center');

  const reducedMotion = useMemo(() => {
    const prefersSys =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    return prefersSys || motionTier === 'off' || motionTier === 'lite';
  }, [motionTier]);

  const drawFrame = useCallback((bank: GuideSpringBank) => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

    const { hx, hy, hw, hh, rv } = computeSpotlightHole(
      bank.L.x,
      bank.T.x,
      bank.R.x,
      bank.B.x
    );

    if (scrimRef.current) {
      scrimRef.current.style.clipPath = buildScrimClipPath(vw, vh, hx, hy, hw, hh);
      scrimRef.current.style.opacity = String(clampNum(bank.scr.x, 0, 1));
    }

    if (reticleRef.current) {
      reticleRef.current.style.transform = `translate3d(${hx}px, ${hy}px, 0)`;
      reticleRef.current.style.width = `${hw}px`;
      reticleRef.current.style.height = `${hh}px`;
      reticleRef.current.style.opacity = String(clampNum(bank.scr.x, 0, 1) * rv);
    }

    if (cardRef.current) {
      const o = clampNum(bank.cv.x, 0, 1);
      const liftY = (1 - bank.cv.x) * 16;
      cardRef.current.style.opacity = String(o);
      cardRef.current.style.transform = `translate3d(${bank.cx.x}px, ${bank.cy.x + liftY}px, 0)`;
    }

    if (toastRef.current) {
      const to = clampNum(bank.ty.x, 0, 1);
      toastRef.current.style.opacity = String(to);
      toastRef.current.style.transform = `translate3d(-50%, ${(1 - bank.ty.x) * 22}px, 0)`;
    }

    if (markRef.current) {
      markRef.current.updateProgress(clampNum(bank.pg.x, 0, 1));
    }
  }, []);

  const physicsRef = useRef<GuidePhysicsLoop | null>(null);
  if (!physicsRef.current) {
    const initX = typeof window !== 'undefined' ? window.innerWidth / 2 : 720;
    const initY = typeof window !== 'undefined' ? window.innerHeight / 2 : 440;
    physicsRef.current = new GuidePhysicsLoop(drawFrame, {
      initialCenterX: initX,
      initialCenterY: initY,
      reducedMotion,
    });
  }

  useEffect(() => {
    physicsRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    const loop = physicsRef.current;
    return () => {
      loop?.dispose();
    };
  }, []);

  // Derive active modal step content
  const isModalVisible =
    snap.mode === 'tour' || snap.mode === 'micro' || snap.mode === 'end';

  const uiStrings = getGuideUiStrings(language);
  const currentTourStep =
    snap.mode === 'tour'
      ? SHARED_TOUR_STEPS[snap.stepIndex] ?? SHARED_TOUR_STEPS[0]
      : null;

  const currentMission = useMemo(() => {
    if (snap.mode !== 'micro' || !snap.activeModuleId) return null;
    return roleMissions.find((m) => m.moduleId === snap.activeModuleId) ?? null;
  }, [snap.mode, snap.activeModuleId, roleMissions]);

  const modalContent = useMemo(() => {
    if (snap.mode === 'end') {
      return {
        emblemKey: 'end',
        label: uiStrings.endLabel,
        title: uiStrings.endTitle,
        body: uiStrings.endBody,
        hint: null as string | null,
        cta: uiStrings.endCta,
        hasSecondarySkip: false,
        skipText: null as string | null,
        pipIndex: null as number | null,
      };
    }

    if (snap.mode === 'micro' && currentMission) {
      const modName =
        currentMission.moduleLabel[language] || currentMission.moduleLabel.fr;
      return {
        emblemKey: currentMission.emblemKey,
        label: `${uiStrings.missionLabelPrefix} · ${modName}`,
        title: currentMission.title[language] || currentMission.title.fr,
        body: currentMission.body[language] || currentMission.body.fr,
        hint: currentMission.hint[language] || currentMission.hint.fr,
        cta: null as string | null,
        hasSecondarySkip: true,
        skipText: uiStrings.skipMission,
        pipIndex: null as number | null,
      };
    }

    if (currentTourStep) {
      const hasActionHint = Boolean(currentTourStep.hint);
      return {
        emblemKey: currentTourStep.emblemKey,
        label: currentTourStep.label[language] || currentTourStep.label.fr,
        title: currentTourStep.title[language] || currentTourStep.title.fr,
        body: currentTourStep.body[language] || currentTourStep.body.fr,
        hint: currentTourStep.hint
          ? currentTourStep.hint[language] || currentTourStep.hint.fr
          : null,
        cta:
          currentTourStep.cta?.[language] || currentTourStep.cta?.fr || null,
        hasSecondarySkip: hasActionHint,
        skipText:
          snap.stepIndex === SHARED_TOUR_STEPS.length - 1
            ? null
            : uiStrings.skipTour,
        pipIndex: snap.stepIndex,
      };
    }

    return null;
  }, [snap.mode, snap.stepIndex, currentMission, currentTourStep, language, uiStrings]);

  // Apply target geometry to springs cleanly (measuring DOM outside draw())
  const placeAndTarget = useCallback(
    (el: HTMLElement | null, side: GuideCardSide) => {
      const loop = physicsRef.current;
      if (!loop) return;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

      const box: RectBox = el
        ? measureElementRectBox(el)
        : { l: vw / 2, t: vh / 2, r: vw / 2, b: vh / 2 };

      assignSpotlightEdgesWithAsymmetry(loop.bank, box);

      const cardEl = cardRef.current;
      const cw =
        vw < 768
          ? vw - 24
          : cardEl?.offsetWidth || DESKTOP_MODAL_WIDTH;
      const ch = cardEl?.offsetHeight || 280;

      const placement = computeGuideCardPlacement({
        targetRect: el ? box : null,
        side: el ? side : null,
        cardWidth: cw,
        cardHeight: ch,
        viewportWidth: vw,
        viewportHeight: vh,
        isRtl,
      });

      sheetPosRef.current = placement.mobileSheetPosition;
      if (cardEl) {
        cardEl.setAttribute('data-mobile-sheet', placement.mobileSheetPosition);
      }

      loop.bank.cx.t = placement.x;
      loop.bank.cy.t = placement.y;
      loop.wake();
    },
    [isRtl]
  );

  // Sync progress mark spring & scrim visibility whenever mode/step/done changes
  useEffect(() => {
    const loop = physicsRef.current;
    if (!loop) return;

    const doneCount = roleMissions.filter(
      (m) => Boolean(snap.completedModules[m.moduleId])
    ).length;

    const p = computeGuideProgress(
      snap.mode,
      snap.stepIndex,
      SHARED_TOUR_STEPS.length,
      doneCount,
      roleMissions.length
    );

    loop.bank.pg.t = p;

    if (isModalVisible) {
      loop.bank.scr.t = 1;
      loop.bank.cv.x = 0;
      loop.bank.cv.v = 0;
      loop.bank.cv.t = 1;
    } else {
      loop.bank.scr.t = 0;
      loop.bank.cv.t = 0;
    }

    loop.wake();
  }, [
    snap.mode,
    snap.stepIndex,
    snap.completedModules,
    roleMissions,
    isModalVisible,
  ]);

  // Toast animation trigger
  useEffect(() => {
    const loop = physicsRef.current;
    if (!loop) return;
    if (snap.toastMessage) {
      loop.bank.ty.x = 0;
      loop.bank.ty.v = 0;
      loop.bank.ty.t = 1;
    } else {
      loop.bank.ty.t = 0;
    }
    loop.wake();
  }, [snap.toastMessage, snap.toastNonce]);

  // Resolve DOM target on step / mission / screen changes (bounded 1200ms observer)
  useEffect(() => {
    if (!isModalVisible) {
      targetElRef.current = null;
      activeSideRef.current = null;
      return;
    }

    const selector =
      snap.mode === 'end'
        ? null
        : snap.mode === 'micro'
        ? currentMission?.actionSelector ?? null
        : currentTourStep?.targetSelector ?? null;

    const fallbackSel =
      snap.mode === 'micro'
        ? currentMission?.fallbackSelector ?? 'main button[data-sq="ctl"], header button'
        : currentTourStep?.fallbackSelector ?? null;

    const side: GuideCardSide =
      snap.mode === 'end'
        ? null
        : snap.mode === 'micro'
        ? 'bl'
        : currentTourStep?.side ?? null;

    activeSideRef.current = side;

    let cancelled = false;
    const waitHandle = resolveGuideTargetBounded(selector, fallbackSel, (el) => {
      if (cancelled) return;
      targetElRef.current = el;
      guideController.setTargetNotFoundFallback(Boolean(selector) && !el);
      // Measure on next animation frame after DOM commit
      requestAnimationFrame(() => {
        if (cancelled) return;
        placeAndTarget(el, el ? side : null);
      });
    });

    const focusTimer = setTimeout(() => {
      if (cancelled) return;
      if (ctaRef.current && modalContent?.cta) {
        try {
          ctaRef.current.focus({ preventScroll: true });
        } catch {
          // ignore focus errors
        }
      }
    }, 60);

    return () => {
      cancelled = true;
      waitHandle.cancel();
      clearTimeout(focusTimer);
    };
  }, [
    isModalVisible,
    snap.mode,
    snap.stepIndex,
    snap.activeModuleId,
    activeScreen,
    currentTourStep,
    currentMission,
    placeAndTarget,
    modalContent?.cta,
  ]);

  // Keep spotlight aligned on resize or scroll while visible
  useEffect(() => {
    if (!isModalVisible) return;
    let raf = 0;
    const scheduleReposition = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = targetElRef.current;
        if (el && el.isConnected) {
          placeAndTarget(el, activeSideRef.current);
        } else {
          placeAndTarget(null, null);
        }
      });
    };
    window.addEventListener('resize', scheduleReposition);
    window.addEventListener('scroll', scheduleReposition, true);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', scheduleReposition);
      window.removeEventListener('scroll', scheduleReposition, true);
    };
  }, [isModalVisible, placeAndTarget]);

  // Focus save/restore + Escape handling
  useEffect(() => {
    if (isModalVisible) {
      if (!prevFocusableRef.current && document.activeElement instanceof HTMLElement) {
        prevFocusableRef.current = document.activeElement;
      }
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          if (snap.mode === 'end') {
            guideController.closeAll();
          } else {
            guideController.skipTour();
          }
        }
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    } else if (prevFocusableRef.current) {
      const prev = prevFocusableRef.current;
      prevFocusableRef.current = null;
      if (prev.isConnected) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          // ignore focus restoration issues
        }
      }
    }
  }, [isModalVisible, snap.mode]);

  // Also allow clicking the spotlighted primary action button during micro-mission if no store event fires yet
  useEffect(() => {
    if (snap.mode !== 'micro' || !currentMission) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (cardRef.current?.contains(target)) return;
      const el = targetElRef.current;
      if (el && (el === target || el.contains(target))) {
        // Defer slightly so modal opens cleanly or action executes, while marking mission done
        setTimeout(() => {
          if (
            guideController.getSnapshot().mode === 'micro' &&
            guideController.getSnapshot().activeModuleId === currentMission.moduleId
          ) {
            guideController.completeMission(currentMission.moduleId, true);
          }
        }, 120);
      }
    };
    document.addEventListener('click', onDocClick, true);
    return () => document.removeEventListener('click', onDocClick, true);
  }, [snap.mode, currentMission]);

  const handlePrimaryCta = () => {
    if (snap.mode === 'end') {
      guideController.closeAll();
      return;
    }
    guideController.advanceTour();
  };

  const handleSecondaryNext = () => {
    if (snap.mode === 'micro' && currentMission) {
      guideController.completeMission(currentMission.moduleId, true);
      return;
    }
    guideController.advanceTour();
  };

  const handleSkip = () => {
    guideController.skipTour();
  };

  const hasHint = Boolean(modalContent?.hint);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="atrium-guide-layer"
      dir={isRtl ? 'rtl' : 'ltr'}
      aria-live="polite"
    >
      {/* Spotlight Scrim (even-odd hole) */}
      <div
        ref={scrimRef}
        id="gd-scrim"
        className="atrium-guide-scrim"
        aria-hidden="true"
      />

      {/* Interaction Blocker (active on explanatory steps without action hints) */}
      <div
        ref={blockRef}
        id="gd-block"
        className={`atrium-guide-block ${
          isModalVisible && !hasHint ? 'is-blocking' : ''
        }`}
        aria-hidden="true"
      />

      {/* Target Reticle with 4 corner handles */}
      <div
        ref={reticleRef}
        id="gd-ret"
        className="atrium-guide-reticle"
        aria-hidden="true"
      >
        <i className="atrium-guide-ret-tl" />
        <i className="atrium-guide-ret-tr" />
        <i className="atrium-guide-ret-bl" />
        <i className="atrium-guide-ret-br" />
      </div>

      {/* 2-Column CSS Grid Modal Card — NEVER set inline display on this node */}
      <div
        ref={cardRef}
        id="gd-card"
        role="dialog"
        aria-modal={isModalVisible ? 'true' : undefined}
        aria-hidden={!isModalVisible}
        aria-labelledby="gd-title"
        data-sq="modal"
        className={`atrium-guide-card ${isModalVisible ? 'is-live' : ''}`}
      >
        {modalContent ? (
          <>
            {/* Row 1: Small-caps label + 44x44 Atrium progressive mark */}
            <div className="atrium-guide-headrow">
              <span className="atrium-guide-label">{modalContent.label}</span>
              <GuideAtriumMark
                markRef={markRef}
                size={44}
                className="ms-auto"
              />
            </div>

            {/* Row 2: Condensed uppercase display title */}
            <h3 id="gd-title" className="atrium-guide-title">
              {modalContent.title}
            </h3>

            {/* Row 3: Concise concrete body copy */}
            <p className="atrium-guide-body">{modalContent.body}</p>

            {/* Row 4: Action Hint (only on clickable steps) */}
            {modalContent.hint ? (
              <div className="atrium-guide-hint">
                <Pointer size={16} strokeWidth={2} className="shrink-0" />
                <span>{modalContent.hint}</span>
              </div>
            ) : null}

            {/* Row 5: Action Controls Row */}
            <div className="atrium-guide-actions">
              {modalContent.cta ? (
                <button
                  ref={ctaRef}
                  type="button"
                  data-sq="ctl"
                  className="atrium-guide-cta"
                  onClick={handlePrimaryCta}
                >
                  {modalContent.cta}
                </button>
              ) : null}

              {modalContent.hasSecondarySkip ? (
                <button
                  type="button"
                  className="atrium-guide-lnk atrium-guide-alt"
                  onClick={handleSecondaryNext}
                >
                  {uiStrings.secondarySkipAction}
                </button>
              ) : null}

              {modalContent.skipText ? (
                <button
                  type="button"
                  className="atrium-guide-lnk ms-auto"
                  onClick={handleSkip}
                >
                  {modalContent.skipText}
                </button>
              ) : null}
            </div>

            {/* Row 6: Tour Pips */}
            {modalContent.pipIndex !== null ? (
              <div className="atrium-guide-pips" aria-hidden="true">
                {SHARED_TOUR_STEPS.map((st, idx) => (
                  <b
                    key={st.id}
                    className={idx <= (modalContent.pipIndex ?? -1) ? 'is-on' : ''}
                  />
                ))}
              </div>
            ) : null}

            {/* Column 2 Full-Bleed Static v7 Native Emblem */}
            <div className="atrium-guide-art" aria-hidden="true">
              <V7NativeEmblem
                emblemKey={modalContent.emblemKey}
                category={canonicalCategory}
              />
            </div>
          </>
        ) : null}
      </div>

      {/* Spring-Animated Action Confirmation Toast */}
      <div
        ref={toastRef}
        id="gd-toast"
        className={`atrium-guide-toast ${snap.toastMessage ? 'is-visible' : ''}`}
        role="status"
        aria-hidden={!snap.toastMessage}
      >
        <Check
          size={16}
          strokeWidth={2.2}
          className="text-[var(--brand-on-dark,#FF8F63)] shrink-0"
        />
        <span>{snap.toastMessage || ''}</span>
      </div>
    </div>,
    document.body
  );
};
