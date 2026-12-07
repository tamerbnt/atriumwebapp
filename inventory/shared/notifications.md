# Screen Sheet — Notification Center & Action Toast Stack (Group 0)

## 1. Header
- **Category:** Shared across all 16 business categories (`CONFIRMED`: `src/components/layout/NotificationDropdown.tsx:53`, `src/components/ui/ToastStack.tsx:79`)
- **Roles:** All authenticated roles (triggers store actions and links to `settings` `'reminders'` / `'notifications_pwa'` tabs — `CONFIRMED`: `NotificationDropdown.tsx:293,312`)
- **Route / Screen Key:**
  - `NotificationDropdown`: Portaled popover anchored top-right (or top-left in `ar` RTL) from TopBar bell (`TopBar.tsx:1354`)
  - `ToastStack`: Persistent root feedback overlay rendered in `App.tsx` (`ToastStack.tsx:78-230`)
- **Files:**
  - `src/components/layout/NotificationDropdown.tsx` (`336` lines; `7` interactive AST controls)
  - `src/components/ui/ToastStack.tsx` (`233` lines; `3` interactive AST controls)
- **How Reached:**
  - `NotificationDropdown`: Clicking TopBar Bell icon (`Notifications` badge) (`TopBar.tsx:1342-1357`).
  - `ToastStack`: Rendered automatically whenever `s.toasts.length > 0` (`ToastStack.tsx:84`).
- **What It Is For (1 line):** Portaled notification inbox for reviewing/navigating/clearing persisted app alerts, paired with a single-card floating toast queue featuring live sync badges and undo fuse timers.

---

## 2. Layout
1. **`NotificationDropdown` (`NotificationDropdown.tsx:120-327`, fixed `top: 76px`, `right/left: 24px`, `w-[390px]`):**
   - **Header Action Strip (`L145-173`):** Shown only when `notifications.length > 0`; contains `'Mark all read'` • `'Clear all'`.
   - **Scrollable Notification List (`L176-285`, `max-h-[380px]`):** `AnimatePresence` cards (`type`: `success | error | warning | info`) with status icon, bold title, unread accent dot, relative timestamp, truncated message, optional action pill button, and `×` dismiss icon.
   - **Footer Links (`L287-323`):** Left button `'Reminder Rules'`, right button `'Alerts & PWA'`.
2. **`ToastStack` (`ToastStack.tsx:125-229`, `<aside aria-live="polite">`):**
   - **Single Visible Card (`toasts[0]`, `L87`):** Status/sync icon (spinner, upload, warning, error, check, x, info), message string + optional inline sync pill (`Saving...`, `Synced`, `Saved locally`, `Conflict`, `Failed`), optional `Undo` OR custom `action.label` button, and `×` dismiss button.
   - **Burning Fuse Progress Bar (`L219-226`):** Shown at bottom of card when `isUndo && !isSaving`, animated over `durationMs` (`6000ms` for undo or `3000ms` default) and paused while hovering (`isPaused`).

---

## 3. Data Shown
- **Notifications (`NotificationDropdown.tsx:53-60,96-118`):**
  - Reads `s.notifications` and `selectUnreadNotificationCountFromState` from store (`Toast/Notification` log populated by store actions).
  - Relative timestamp formatted into `'Just now'` / `'Xm ago'` / `'Xh ago'` / `'Xd ago'` (and FR/AR variants).
- **Toasts (`ToastStack.tsx:79-97`):**
  - Reads `s.toasts` (`toasts[0]` only — max 1 visible toast per spec).
  - Sync badge tag (`getSyncPillTag`, `L45-60`): `'saving' | 'synced' | 'local' | 'conflict' | 'error'`.
  - Backward-compatibility empty exports `SALON_NOTIFICATION_POOLS` & `CATEGORY_NOTIFICATION_POOLS` (`L35-36`).

---

## 4. Controls

### 4A. `NotificationDropdown.tsx` (`7` AST nodes)
| Loc | Element Type | Label | Visible / Disabled | Action / Handler |
|---|---|---|---|---|
| `NotificationDropdown.tsx:147` | `button` | `'Mark all read'` / `'Tout lire'` / `'قراءة الكل'` | When `notifications.length > 0` | `markAllNotificationsAsRead()` |
| `NotificationDropdown.tsx:160` | `button` | `'Clear all'` / `'Tout effacer'` / `'مسح الكل'` | When `notifications.length > 0` | `clearAllNotifications()` |
| `NotificationDropdown.tsx:206` | `motion.div` (row card) | `{notif.title} · {notif.message}` | One per item in `notifications` | If unread, calls `markNotificationAsRead(notif.id)` |
| `NotificationDropdown.tsx:246` | `button` (Action pill) | `notif.action?.label` or `'View'` / `'Afficher'` / `'عرض'` | When `notif.action \|\| notif.targetScreen` | `stopPropagation()`, marks read, runs `notif.action.onClick()` OR `setScreen(targetScreen)`, closes dropdown |
| `NotificationDropdown.tsx:267` | `button` (`×`) | `Dismiss` (`aria-label="Dismiss notification"`) | Per notification row | `stopPropagation()`, `removeNotification(notif.id)` |
| `NotificationDropdown.tsx:288` | `button` (`data-testid="notif-manage-reminders-btn"`) | `'Reminder Rules'` / `'Règles de rappels'` / `'إعدادات وقواعد التذكير'` | Always visible | `openSettingsTabAction('reminders')` + `onClose()` |
| `NotificationDropdown.tsx:307` | `button` (`data-testid="notif-manage-pwa-btn"`) | `'Alerts & PWA'` / `'Notifs & PWA'` / `'الإشعارات والتطبيق'` | Always visible | `openSettingsTabAction('notifications_pwa')` + `onClose()` |

### 4B. `ToastStack.tsx` (`3` AST nodes)
| Loc | Element Type | Label | Visible / Disabled | Action / Handler |
|---|---|---|---|---|
| `ToastStack.tsx:166` | `button` (Undo) | `activeToast.undoLabel \|\| getUndoButtonLabel(language)` | When `activeToast.hasUndo && activeToast.onUndo` | `beginToastExit(activeToast.id)` then `await undoFn()` |
| `ToastStack.tsx:183` | `button` (Action) | `activeToast.action.label` | When `!isUndo && activeToast.action` | `beginToastExit(activeToast.id)` then `await act.onClick()` |
| `ToastStack.tsx:203` | `button` (`×`) | `'Dismiss'` / `'Fermer'` / `'إغلاق'` | Always visible on active toast | `beginToastExit(activeToast.id)` |

---

## 5. Row and Bulk Actions
- Notification rows support click-to-mark-read, row-specific navigation/callback button, and single-row dismiss (`L217,246,267`).
- Top bar provides bulk `'Mark all read'` and `'Clear all'` actions (`L147,160`).

---

## 6. Detail Drawers and Inspectors
- None.

---

## 7. Modals and Popups
- `NotificationDropdown` closes on `Escape` or outside `pointerdown` (ignoring `!target.closest('button[aria-label="Open notifications menu"]')`, `L69-85`).

---

## 8. Print and Export
- None.

---

## 9. States
- **Empty Notifications (`L178-199`):** Displays single card `'No notifications'` / `'Aucune notification'` / `'لا توجد إشعارات'` with green check icon; hides top bulk action strip.
- **Toast Auto-Dismiss / Pause (`ToastStack.tsx:138-139,219-226`):** `onMouseEnter` pauses toast countdown (`pauseToast`), `onMouseLeave` resumes (`resumeToast`); fuse bar is hidden while `syncStatus === 'saving'` so async mutations never time out mid-save.

---

## 10. Role Differences
- **Missing Gate in Notification Footer (`CONFIRMED` — `NotificationDropdown.tsx:293,312`):** Unlike `TopBar.tsx` account menu (which hides `Settings` behind `canOpenSettings`), `'Reminder Rules'` and `'Alerts & PWA'` buttons in `NotificationDropdown` are rendered unconditionally for every role and call `openSettingsTabAction(...)` directly without checking `canAccessRoute(..., 'settings')`.

---

## 11. Vocabulary
- **`t()` Keys:** `0` (`NotificationDropdown` and `ToastStack` use inline `language === 'ar' ? ... : language === 'fr' ? ... : ...` ternaries and `undoEngine.getUndoButtonLabel(language)`).
- **Hardcoded English Strings (`CONFIRMED`):**
  - `NotificationDropdown.tsx:124`: `aria-label="Notifications"`
  - `NotificationDropdown.tsx:275-276`: `title="Dismiss"`, `aria-label="Dismiss notification"`
  - `ToastStack.tsx:127`: `aria-label="Action feedback notifications"`

---

## 12. What Each Control Does

| Control | Effect Type | Real Marker | Evidence |
|---|---|---|---|
| `Mark all read` / `Clear all` / Dismiss row / Mark row read | Data change | `LOCAL-ONLY` (store notification list state) | `NotificationDropdown.tsx:150,163,218,273` |
| Notification Action Pill | Navigation / Callback | `UI-ONLY` (plus delegated callback) | `NotificationDropdown.tsx:253-257` |
| `Reminder Rules` / `Alerts & PWA` Footer Buttons | Navigation | `UI-ONLY` | `NotificationDropdown.tsx:293,312` (`openSettingsTabAction`) |
| Toast Undo Button | Data change (reverts mutation) | `REAL` / `LOCAL-ONLY` (depends on underlying command's `onUndo`) | `ToastStack.tsx:170-177` |
| Toast Custom Action / Dismiss (`×`) | Navigation / UI state | `UI-ONLY` | `ToastStack.tsx:187-194,207-209` |

---

## 13. Observations (Evaluation Only)
- **Permission Bypass Gap in Notification Footer (`CONFIRMED` — `NotificationDropdown.tsx:288-323`):** Footer buttons trigger `openSettingsTabAction('reminders')` and `openSettingsTabAction('notifications_pwa')` for all roles, even non-executive roles where `TopBar` hides Settings. Whether `App.tsx` route guard intercepts or allows viewing that screen depends on root router enforcement.
- **Tight Selector Coupling (`CONFIRMED` — `NotificationDropdown.tsx:74`):** Outside-click logic relies on `'button[aria-label="Open notifications menu"]'` in `TopBar.tsx:1350`, preventing localization of that English `aria-label` without updating the selector.
- **Toast Undo Queue Visibility (`CONFIRMED` — `ToastStack.tsx:87`):** Only `toasts[0]` is rendered; if multiple toasts enqueue simultaneously, stacked items are hidden until the head exits.
- **Dead Backward-Compatibility Exports (`CONFIRMED` — `ToastStack.tsx:35-36`):** `SALON_NOTIFICATION_POOLS` and `CATEGORY_NOTIFICATION_POOLS` export empty objects only.
