import {
  AlertCircle,
  Bell,
  BellRing,
  Check,
  Clock,
  Moon,
  RotateCcw,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarView } from './components/CalendarView';
import { CommandPalette } from './components/CommandPalette';
import { MobileCaptureSheet } from './components/MobileCaptureSheet';
import { NotesView } from './components/NotesView';
import { SharedView } from './components/SharedView';
import { Sidebar } from './components/Sidebar';
import { StatsAndSettingsView } from './components/StatsAndSettingsView';
import { TaskInspector } from './components/TaskInspector';
import { TodayView } from './components/TodayView';
import { useSoloStore } from './store/useSoloStore';
import { LifeMode, NavSection } from './types/solo';
import { isTaskDoneOnDay, taskOccursOnDay, toDayKey } from './utils/dateUtils';
import { sheetSpring } from './utils/motion';
import { ParsedQuickInput } from './utils/quickParse';
import {
  ActiveReminderAlert,
  findDueReminders,
  playGentleChime,
  sendBrowserNotification,
} from './utils/reminders';

export default function App() {
  const store = useSoloStore();
  const { state } = store;

  const [section, setSection] = useState<NavSection>('today');
  const [inspectedTaskId, setInspectedTaskId] = useState<string | null>(null);
  const [selectedNoteFromSearch, setSelectedNoteFromSearch] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileCaptureOpen, setMobileCaptureOpen] = useState(false);
  const [notifCenterOpen, setNotifCenterOpen] = useState(false);
  const [activeAlert, setActiveAlert] = useState<ActiveReminderAlert | null>(null);

  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const firedRemindersRef = useRef<Set<string>>(new Set());

  const todayKey = toDayKey();

  const { counts, overdueList, upcomingTodayList } = useMemo(() => {
    const mode = state.profile.lifeMode;
    const filtered = state.tasks.filter((t) => mode === 'all' || t.lifeMode === mode);
    const todayOpenTasks = filtered.filter(
      (t) =>
        taskOccursOnDay(t, todayKey) &&
        !isTaskDoneOnDay(t, todayKey) &&
        t.occurrences?.[todayKey]?.status !== 'skipped'
    );
    const overdue = filtered
      .filter(
        (t) =>
          t.repeat === 'none' &&
          t.state !== 'completed' &&
          t.planDate &&
          t.planDate < todayKey
      )
      .sort((a, b) => a.planDate.localeCompare(b.planDate));
    const upcomingToday = todayOpenTasks
      .filter((t) => Boolean(t.planTime))
      .sort((a, b) => a.planTime.localeCompare(b.planTime));
    const inboxOpen = filtered.filter((t) => !t.planDate && t.state !== 'completed').length;
    const sharedOpen = state.sharedSpaces.reduce(
      (acc, space) => acc + space.tasks.filter((t) => t.state !== 'completed').length,
      0
    );

    return {
      overdueList: overdue,
      upcomingTodayList: upcomingToday,
      counts: {
        todayOpen: todayOpenTasks.length,
        overdue: overdue.length,
        calendarToday: upcomingToday.length,
        inboxOpen,
        notes: state.notes.length,
        sharedOpen,
        notifications: overdue.length + upcomingToday.length,
      },
    };
  }, [state.tasks, state.notes, state.sharedSpaces, state.profile.lifeMode, todayKey]);

  const inspectedTask = useMemo(
    () => state.tasks.find((t) => t.id === inspectedTaskId) || null,
    [state.tasks, inspectedTaskId]
  );

  // Trigger a reminder (in-app liquid glass alert + optional sound + browser OS notification)
  const triggerReminderAlert = useCallback(
    (alert: ActiveReminderAlert) => {
      setActiveAlert(alert);
      if (state.profile.reminderSound) {
        playGentleChime();
      }
      const notifTitle = state.profile.privateReminders ? 'Rappel Sōlo' : alert.title;
      const notifBody = state.profile.privateReminders
        ? `Événement prévu à ${alert.timeLabel}`
        : alert.travelMin > 0
          ? `Prévu à ${alert.timeLabel} · +${alert.travelMin} min de trajet`
          : `Prévu à ${alert.timeLabel}`;
      sendBrowserNotification(notifTitle, notifBody);
    },
    [state.profile.privateReminders, state.profile.reminderSound]
  );

  // Live Reminder Scheduler (checks every 20 seconds while app is open)
  useEffect(() => {
    if (!state.profile.remindersEnabled) return;

    const check = () => {
      const due = findDueReminders(state.tasks, firedRemindersRef.current, new Date());
      if (due.length > 0) {
        const first = due[0];
        firedRemindersRef.current.add(first.fireKey);
        triggerReminderAlert(first);
      }
    };

    check();
    const id = window.setInterval(check, 20_000);
    return () => window.clearInterval(id);
  }, [state.tasks, state.profile.remindersEnabled, triggerReminderAlert]);

  const handleSnoozeAlert = () => {
    if (!activeAlert) return;
    const snoozed = { ...activeAlert, id: `${activeAlert.id}_snooze_${Date.now()}` };
    setActiveAlert(null);
    store.showToast('Rappel reporté de 10 min');
    window.setTimeout(() => {
      triggerReminderAlert(snoozed);
    }, 10 * 60_000);
  };

  const handleTestReminder = () => {
    const nextTimed = state.tasks.find((t) => t.planTime && t.state !== 'completed');
    setNotifCenterOpen(false);
    triggerReminderAlert({
      id: `test_${Date.now()}`,
      taskId: nextTimed?.id || '',
      title: nextTimed?.title || 'Déjeuner avec Camille',
      timeLabel: nextTimed?.planTime || '12:30',
      travelMin: nextTimed?.travelMin || 15,
      location: nextTimed?.location || '',
      fireKey: `test_${Date.now()}`,
    });
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
        return;
      }

      if (e.key === 'Escape') {
        if (commandOpen) setCommandOpen(false);
        else if (notifCenterOpen) setNotifCenterOpen(false);
        else if (mobileCaptureOpen) setMobileCaptureOpen(false);
        else if (inspectedTaskId) setInspectedTaskId(null);
        else if (activeAlert) setActiveAlert(null);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isTyping) return;

      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        if (window.innerWidth < 640) {
          setMobileCaptureOpen(true);
        } else if (section !== 'today') {
          setSection('today');
          window.setTimeout(() => quickInputRef.current?.focus(), 60);
        } else {
          quickInputRef.current?.focus();
        }
      } else if (e.key === '1') {
        setSection('today');
      } else if (e.key === '2') {
        setSection('calendar');
      } else if (e.key === '3') {
        setSection('notes');
      } else if (e.key === '4') {
        setSection('shared');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen, notifCenterOpen, mobileCaptureOpen, inspectedTaskId, activeAlert, section]);

  const handleCreateTask = (parsed: ParsedQuickInput) => {
    store.addTask({
      title: parsed.title,
      planDate: parsed.planDate,
      planTime: parsed.planTime,
      durationMin: parsed.durationMin,
      importance: parsed.importance,
      kind: parsed.kind,
      lifeMode: parsed.lifeMode,
      tags: parsed.tags,
    });
    store.showToast('Tâche ajoutée');
  };

  const handleCreateQuickNote = (title: string) => {
    const note = store.addNote({ title, content: '' });
    setSelectedNoteFromSearch(note.id);
    setSection('notes');
  };

  const handlePromoteNoteItemToToday = (title: string) => {
    store.addTask({
      title,
      planDate: todayKey,
      importance: 2,
    });
    store.showToast('Ajouté à Aujourd’hui');
  };

  const cycleLifeMode = () => {
    const order: LifeMode[] = ['all', 'personal', 'pro'];
    const idx = order.indexOf(state.profile.lifeMode);
    store.setLifeMode(order[(idx + 1) % order.length]);
  };

  const lifeModeLabel =
    state.profile.lifeMode === 'all'
      ? 'Tout'
      : state.profile.lifeMode === 'personal'
        ? 'Perso'
        : 'Pro';

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-dvh w-full max-w-full flex overflow-hidden text-[var(--solo-text)]">
        {/* Multi-Chromatic Textured Aurora Field + Caustic Ribbons + Mineral Grain */}
        <div className="solo-ambient" aria-hidden="true">
          <div className="solo-ambient-orb solo-ambient-orb-1" />
          <div className="solo-ambient-orb solo-ambient-orb-2" />
          <div className="solo-ambient-orb solo-ambient-orb-3" />
          <div className="solo-ambient-orb solo-ambient-orb-4" />
          <div className="solo-ambient-orb solo-ambient-orb-5" />
          <div className="solo-ambient-ribbon" />
          <div className="solo-texture-grain" />
        </div>

        <Sidebar
          active={section}
          onSelect={setSection}
          lifeMode={state.profile.lifeMode}
          onChangeLifeMode={store.setLifeMode}
          colorMode={state.profile.colorMode}
          onToggleColorMode={store.toggleColorMode}
          onOpenSearch={() => setCommandOpen(true)}
          onOpenNotifications={() => setNotifCenterOpen((o) => !o)}
          onOpenMobileCapture={() => setMobileCaptureOpen(true)}
          counts={counts}
        />

        {/* Main Content Viewport (Strict zero horizontal or outer vertical scroll) */}
        <div className="relative z-10 flex-1 min-w-0 max-w-full h-full flex flex-col overflow-hidden">
          {/* Ultra-Compact Mobile Header (38px) with Live Notification Bell */}
          <header className="md:hidden shrink-0 flex items-center justify-between px-2.5 h-[38px] border-b border-[var(--solo-border)] solo-glass border-x-0 border-t-0">
            <button
              type="button"
              onClick={() => setSection('today')}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span
                className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-display font-bold solo-glass-btn"
                aria-hidden="true"
              >
                S
              </span>
              <span className="font-display text-[13px] font-bold tracking-tight text-[var(--solo-text)]">
                Sōlo
              </span>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={cycleLifeMode}
                className="px-2 h-6 rounded-[8px] solo-btn-secondary text-[10.5px] font-semibold text-[var(--solo-text-muted)] whitespace-nowrap"
                title="Changer de contexte (Tout / Perso / Pro)"
              >
                {lifeModeLabel}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setCommandOpen(true)}
                aria-label="Rechercher"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
              >
                <Search className="w-3.5 h-3.5" />
              </motion.button>

              {/* Live Notification Bell + Glossy Badge */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setNotifCenterOpen((o) => !o)}
                aria-label="Notifications et rappels"
                className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                  notifCenterOpen
                    ? 'text-[var(--solo-accent)] bg-[var(--solo-accent-soft)]'
                    : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                {counts.notifications > 0 && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 scale-[0.86] ${
                      counts.overdue > 0 ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                    }`}
                  >
                    {counts.notifications > 9 ? '9+' : counts.notifications}
                  </span>
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={store.toggleColorMode}
                aria-label={
                  state.profile.colorMode === 'dark'
                    ? 'Passer en mode clair'
                    : 'Passer en mode sombre'
                }
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
              >
                {state.profile.colorMode === 'dark' ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setSection('settings')}
                aria-label="Bilan et réglages"
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                  section === 'settings'
                    ? 'text-[var(--solo-accent)] bg-[var(--solo-accent-soft)]'
                    : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
              </motion.button>
            </div>
          </header>

          <main className="flex-1 min-h-0 min-w-0 w-full max-w-full overflow-hidden">
            <div
              key={section}
              className="h-full w-full min-w-0 max-w-full overflow-hidden solo-view-enter"
            >
              {section === 'today' && (
                <TodayView
                  tasks={state.tasks}
                  lifeMode={state.profile.lifeMode}
                  profileName={state.profile.name}
                  dayStartHour={state.profile.dayStartHour}
                  dayEndHour={state.profile.dayEndHour}
                  showCompleted={state.profile.showCompletedToday}
                  quickInputRef={quickInputRef}
                  onCreateTask={handleCreateTask}
                  onToggleDone={store.toggleTaskDone}
                  onToggleStep={store.toggleTaskStep}
                  onUpdateTask={store.updateTask}
                  onSkipTask={store.skipTaskForDay}
                  onDeleteTask={store.deleteTask}
                  onInspectTask={setInspectedTaskId}
                  onToggleShowCompleted={() =>
                    store.updateProfile({ showCompletedToday: !state.profile.showCompletedToday })
                  }
                />
              )}

              {section === 'calendar' && (
                <CalendarView
                  tasks={state.tasks}
                  lifeMode={state.profile.lifeMode}
                  onCreateTask={handleCreateTask}
                  onToggleDone={store.toggleTaskDone}
                  onUpdateTask={store.updateTask}
                  onInspectTask={setInspectedTaskId}
                />
              )}

              {section === 'notes' && (
                <NotesView
                  notes={state.notes}
                  lifeMode={state.profile.lifeMode}
                  initialSelectedNoteId={selectedNoteFromSearch}
                  onAddNote={store.addNote}
                  onUpdateNote={store.updateNote}
                  onDeleteNote={store.deleteNote}
                  onPromoteToToday={handlePromoteNoteItemToToday}
                />
              )}

              {section === 'shared' && (
                <SharedView
                  spaces={state.sharedSpaces}
                  activeSpaceId={store.activeSharedSpaceId}
                  onSelectSpace={store.setActiveSharedSpaceId}
                  isSignedIn={Boolean(store.firebaseUser)}
                  currentUserId={store.firebaseUser?.uid || ''}
                  pendingInviteCode={store.pendingInviteCode}
                  onJoinSpace={store.joinSharedSpace}
                  onCreateSpace={store.addSharedSpace}
                  onAddTask={store.addSharedTask}
                  onToggleTask={store.toggleSharedTask}
                  onDeleteTask={store.deleteSharedTask}
                  onAddNote={store.addSharedNote}
                  onUpdateNote={store.updateSharedNote}
                  onUpdateRole={store.updateMemberRole}
                  onAddMember={store.addSharedMember}
                  onRegenerateCode={store.regenerateInviteCode}
                  onNotify={(msg) => store.showToast(msg)}
                />
              )}

              {section === 'settings' && (
                <StatsAndSettingsView
                  state={state}
                  accountEmail={store.firebaseUser?.email || ''}
                  accountName={store.firebaseUser?.displayName || ''}
                  isSignedIn={Boolean(store.firebaseUser)}
                  syncStatus={store.syncStatus}
                  syncConflict={store.syncConflict}
                  onSignIn={store.signIn}
                  onRegister={store.register}
                  onResetPassword={store.resetPassword}
                  onSignOut={store.signOut}
                  onResolveConflict={store.resolveSyncConflict}
                  onJoinSpace={store.joinSharedSpace}
                  onUpdateProfile={store.updateProfile}
                  onToggleColorMode={store.toggleColorMode}
                  onExportJson={store.exportJson}
                  onImportJson={store.importJson}
                  onClearAll={store.clearAllExamples}
                  onTestReminder={handleTestReminder}
                  onNotify={(msg) => store.showToast(msg)}
                />
              )}
            </div>
          </main>
        </div>

        {/* Interactive 3D Liquid-Glass Notification Center Drawer/Popover */}
        <AnimatePresence>
          {notifCenterOpen && (
            <div className="fixed inset-0 z-40">
              <div
                className="fixed inset-0 bg-black/15"
                onClick={() => setNotifCenterOpen(false)}
                aria-hidden="true"
              />
              <motion.div
                initial={{ opacity: 0, y: -12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.97 }}
                transition={sheetSpring}
                role="dialog"
                aria-label="Centre de notifications"
                className="fixed top-11 right-2.5 left-2.5 sm:left-auto sm:right-4 md:top-3 md:left-[66px] xl:left-[206px] md:right-auto sm:w-[340px] max-h-[72vh] solo-glass-elevated rounded-2xl flex flex-col overflow-hidden z-50"
              >
                <div className="shrink-0 px-3.5 h-10 border-b border-[var(--solo-border)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <BellRing className="w-3.5 h-3.5 text-[var(--solo-accent)] shrink-0" />
                    <span className="font-display text-xs font-bold text-[var(--solo-text)]">
                      Alertes &amp; rappels
                    </span>
                    {counts.notifications > 0 && (
                      <span
                        className={
                          counts.overdue > 0 ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                        }
                      >
                        {counts.notifications}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleTestReminder}
                      className="px-2.5 h-6 rounded-[8px] solo-btn-secondary text-[10.5px] font-semibold text-[var(--solo-accent)]"
                    >
                      Tester
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotifCenterOpen(false)}
                      aria-label="Fermer"
                      className="w-6 h-6 rounded-[8px] solo-btn-secondary flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto overflow-x-hidden solo-scroll divide-y divide-[var(--solo-border)]">
                  {overdueList.length === 0 && upcomingTodayList.length === 0 ? (
                    <div className="px-4 py-7 text-center">
                      <p className="font-display text-xs font-semibold text-[var(--solo-text)]">
                        Tout est calme.
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--solo-text-muted)]">
                        Aucun retard ni rappel horaire en attente.
                      </p>
                    </div>
                  ) : (
                    <>
                      {overdueList.map((task) => (
                        <div
                          key={`ov-${task.id}`}
                          className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--solo-surface-subtle)] transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedTaskId(task.id);
                              setNotifCenterOpen(false);
                            }}
                            className="flex items-center gap-2 min-w-0 text-left flex-1"
                          >
                            <AlertCircle className="w-3.5 h-3.5 text-[var(--solo-danger)] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[var(--solo-text)] truncate">
                                {task.title}
                              </p>
                              <p className="text-[10.5px] text-[var(--solo-danger)]">
                                En retard · {task.planDate}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => store.updateTask(task.id, { planDate: todayKey })}
                            className="px-2 h-6 rounded-md text-[10.5px] font-semibold bg-[var(--solo-danger-soft)] text-[var(--solo-danger)] shrink-0"
                          >
                            Aujourd’hui
                          </button>
                        </div>
                      ))}

                      {upcomingTodayList.map((task) => (
                        <div
                          key={`up-${task.id}`}
                          className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--solo-surface-subtle)] transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedTaskId(task.id);
                              setNotifCenterOpen(false);
                            }}
                            className="flex items-center gap-2 min-w-0 text-left flex-1"
                          >
                            <Clock className="w-3.5 h-3.5 text-[var(--solo-accent)] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[var(--solo-text)] truncate">
                                {task.title}
                              </p>
                              <p className="text-[10.5px] text-[var(--solo-text-muted)] tabular-nums">
                                {task.planTime}
                                {task.travelMin > 0 ? ` · +${task.travelMin}m trajet` : ''}
                                {task.reminderMin >= 0
                                  ? ` · Rappel ${task.reminderMin === 0 ? 'à l’heure' : `${task.reminderMin}m`}`
                                  : ''}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => store.toggleTaskDone(task.id, todayKey)}
                            aria-label="Terminer"
                            className="w-6 h-6 rounded-md border border-[var(--solo-border-strong)] flex items-center justify-center text-[var(--solo-text-muted)] hover:border-[var(--solo-accent)] hover:text-[var(--solo-accent)] shrink-0"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </div>

                <div className="shrink-0 px-3 py-2 border-t border-[var(--solo-border)] flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.profile.remindersEnabled}
                    onClick={() =>
                      store.updateProfile({ remindersEnabled: !state.profile.remindersEnabled })
                    }
                    className="flex items-center gap-2 text-[var(--solo-text-muted)]"
                  >
                    <span className="solo-switch scale-[0.86]" data-checked={state.profile.remindersEnabled}>
                      <span className="solo-switch-thumb" />
                    </span>
                    <span>Rappels actifs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifCenterOpen(false);
                      setSection('settings');
                    }}
                    className="px-2 h-6 rounded-[8px] solo-btn-secondary font-semibold text-[var(--solo-accent)]"
                  >
                    Réglages
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Live Floating Liquid-Glass Reminder Notification Banner */}
        <AnimatePresence>
          {activeAlert && (
            <motion.div
              key={activeAlert.id}
              initial={{ opacity: 0, y: -24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.96 }}
              transition={sheetSpring}
              role="alert"
              className="fixed top-4 inset-x-3 sm:inset-x-auto sm:right-5 sm:w-[370px] z-50 solo-glass-elevated rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-start gap-3">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--solo-accent-soft)',
                    color: 'var(--solo-accent)',
                  }}
                >
                  <BellRing className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold text-[var(--solo-accent)]">
                    Rappel Sōlo · {activeAlert.timeLabel}
                    {activeAlert.travelMin > 0 ? ` (+${activeAlert.travelMin} min trajet)` : ''}
                  </p>
                  <p className="font-display text-sm font-bold text-[var(--solo-text)] mt-0.5 truncate">
                    {state.profile.privateReminders ? 'Événement à venir' : activeAlert.title}
                  </p>
                  {!state.profile.privateReminders && activeAlert.location && (
                    <p className="text-xs text-[var(--solo-text-muted)] truncate mt-0.5">
                      {activeAlert.location}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveAlert(null)}
                  aria-label="Fermer le rappel"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface-subtle)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={handleSnoozeAlert}
                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-[10px] solo-btn-secondary text-xs font-medium"
                >
                  <Clock className="w-3 h-3" />
                  <span>+10 min</span>
                </button>
                {activeAlert.taskId && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedTaskId(activeAlert.taskId);
                      setActiveAlert(null);
                    }}
                    className="px-2.5 h-8 rounded-[10px] solo-btn-secondary text-xs font-medium"
                  >
                    Ouvrir
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveAlert(null)}
                  className="px-3.5 h-8 rounded-[10px] text-xs font-semibold solo-glass-btn"
                >
                  OK
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Responsive Liquid-Glass Task Inspector */}
        <TaskInspector
          task={inspectedTask}
          onClose={() => setInspectedTaskId(null)}
          onUpdate={store.updateTask}
          onToggleDone={(id) => store.toggleTaskDone(id, todayKey)}
          onDelete={store.deleteTask}
        />

        {/* Mobile Thumb-First Quick Capture Sheet */}
        <MobileCaptureSheet
          open={mobileCaptureOpen}
          defaultLifeMode={state.profile.lifeMode === 'pro' ? 'pro' : 'personal'}
          onClose={() => setMobileCaptureOpen(false)}
          onCreateTask={handleCreateTask}
          onCreateNote={handleCreateQuickNote}
        />

        {/* Global Command Palette (Ctrl + K) */}
        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          tasks={state.tasks}
          notes={state.notes}
          onNavigate={setSection}
          onInspectTask={setInspectedTaskId}
          onOpenNote={(noteId) => {
            setSelectedNoteFromSearch(noteId);
            setSection('notes');
          }}
          onQuickCreateTask={handleCreateTask}
          onCreateNote={() => {
            const note = store.addNote();
            setSelectedNoteFromSearch(note.id);
          }}
        />

        {/* Liquid-Glass Toast with 1-click Undo */}
        <AnimatePresence>
          {store.toast && (
            <motion.div
              key={store.toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={sheetSpring}
              role="status"
              aria-live="polite"
              className="fixed bottom-16 md:bottom-5 right-3 md:right-5 z-50 flex items-center gap-3 px-3.5 py-2 rounded-2xl solo-glass-elevated text-xs sm:text-sm text-[var(--solo-text)]"
            >
              <span>{store.toast.text}</span>
              {store.toast.canUndo && store.canUndo && (
                <button
                  type="button"
                  onClick={store.undo}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--solo-accent)] hover:underline whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Annuler</span>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
