import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  GripVertical,
  Inbox,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SunMedium,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DragEvent, FormEvent, RefObject, useEffect, useMemo, useState } from 'react';
import { LifeMode, SoloTask } from '../types/solo';
import {
  addDays,
  formatDayLabel,
  formatFullFrenchDate,
  isTaskDoneOnDay,
  taskOccursOnDay,
  toDayKey,
} from '../utils/dateUtils';
import { snappySpring } from '../utils/motion';
import { ParsedQuickInput } from '../utils/quickParse';
import { QuickCapture } from './QuickCapture';

interface TodayViewProps {
  tasks: SoloTask[];
  lifeMode: LifeMode;
  profileName: string;
  dayStartHour: number;
  dayEndHour: number;
  showCompleted: boolean;
  quickInputRef: RefObject<HTMLInputElement | null>;
  onCreateTask: (parsed: ParsedQuickInput) => void;
  onToggleDone: (taskId: string, dayKey?: string) => void;
  onToggleStep: (taskId: string, stepId: string) => void;
  onUpdateTask: (taskId: string, patch: Partial<SoloTask>) => void;
  onSkipTask: (taskId: string, dayKey: string) => void;
  onDeleteTask: (taskId: string) => void;
  onInspectTask: (taskId: string) => void;
  onToggleShowCompleted: () => void;
}

const IMPORTANCE_LABEL: Record<number, string> = {
  1: 'Léger',
  2: 'Normal',
  3: 'Prioritaire',
};

export function TodayView({
  tasks,
  lifeMode,
  profileName,
  dayStartHour,
  dayEndHour,
  showCompleted,
  quickInputRef,
  onCreateTask,
  onToggleDone,
  onToggleStep,
  onUpdateTask,
  onSkipTask,
  onDeleteTask,
  onInspectTask,
  onToggleShowCompleted,
}: TodayViewProps) {
  const todayKey = toDayKey();
  const tomorrowKey = addDays(todayKey, 1);

  const [listTab, setListTab] = useState<'today' | 'inbox'>('today');
  const [mobilePane, setMobilePane] = useState<'today' | 'timeline' | 'inbox'>('today');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [hoverHour, setHoverHour] = useState<number | null>(null);
  const [inlineHourSlot, setInlineHourSlot] = useState<number | null>(null);
  const [inlineSlotTitle, setInlineSlotTitle] = useState('');

  // Compact Focus Timer (25 min) — inline pill in top bar, expands only when running/active
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const [nowMinutes, setNowMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const filteredTasks = useMemo(
    () => tasks.filter((t) => lifeMode === 'all' || t.lifeMode === lifeMode),
    [tasks, lifeMode]
  );

  const overdueTasks = useMemo(
    () =>
      filteredTasks
        .filter(
          (t) =>
            t.repeat === 'none' &&
            t.state !== 'completed' &&
            t.planDate &&
            t.planDate < todayKey
        )
        .sort((a, b) => a.planDate.localeCompare(b.planDate)),
    [filteredTasks, todayKey]
  );

  const todayTasks = useMemo(() => {
    return filteredTasks
      .filter(
        (t) =>
          taskOccursOnDay(t, todayKey) &&
          t.occurrences?.[todayKey]?.status !== 'skipped'
      )
      .sort((a, b) => {
        const aDone = isTaskDoneOnDay(a, todayKey) ? 1 : 0;
        const bDone = isTaskDoneOnDay(b, todayKey) ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        if (b.importance !== a.importance) return b.importance - a.importance;
        return (a.planTime || '99:99').localeCompare(b.planTime || '99:99');
      });
  }, [filteredTasks, todayKey]);

  const openTodayTasks = todayTasks.filter((t) => !isTaskDoneOnDay(t, todayKey));
  const doneTodayTasks = todayTasks.filter((t) => isTaskDoneOnDay(t, todayKey));

  const inboxTasks = useMemo(
    () =>
      filteredTasks
        .filter((t) => !t.planDate && t.state !== 'completed')
        .sort((a, b) => b.importance - a.importance || b.createdAt - a.createdAt),
    [filteredTasks]
  );

  const scheduledToday = useMemo(
    () =>
      todayTasks
        .filter((t) => Boolean(t.planTime))
        .sort((a, b) => a.planTime.localeCompare(b.planTime)),
    [todayTasks]
  );

  const hours = useMemo(() => {
    const start = Math.max(0, Math.min(12, dayStartHour));
    const end = Math.max(start + 1, Math.min(23, dayEndHour));
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [dayStartHour, dayEndHour]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    const base = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
    return profileName ? `${base}, ${profileName}` : base;
  }, [profileName]);

  const focusTask = useMemo(
    () => tasks.find((t) => t.id === focusTaskId) || openTodayTasks[0] || null,
    [tasks, focusTaskId, openTodayTasks]
  );

  const handleDragStart = (e: DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnHour = (e: DragEvent, hour: number) => {
    e.preventDefault();
    const id = draggedTaskId || e.dataTransfer.getData('text/plain');
    setHoverHour(null);
    setDraggedTaskId(null);
    if (!id) return;
    const planTime = `${String(hour).padStart(2, '0')}:00`;
    onUpdateTask(id, { planDate: todayKey, planTime });
  };

  const handleInlineSlotSubmit = (e: FormEvent, hour: number) => {
    e.preventDefault();
    if (!inlineSlotTitle.trim()) {
      setInlineHourSlot(null);
      return;
    }
    const planTime = `${String(hour).padStart(2, '0')}:00`;
    onCreateTask({
      title: inlineSlotTitle.trim(),
      planDate: todayKey,
      planTime,
      durationMin: 60,
      importance: 2,
      kind: 'appointment',
      lifeMode: lifeMode === 'pro' ? 'pro' : 'personal',
      tags: [],
    });
    setInlineSlotTitle('');
    setInlineHourSlot(null);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const renderTaskRow = (task: SoloTask, isInbox = false) => {
    const done = isTaskDoneOnDay(task, isInbox ? undefined : todayKey);
    const hasSteps = task.steps.length > 0;
    const doneSteps = task.steps.filter((s) => s.done).length;
    const expanded = expandedTaskId === task.id;

    const metaParts: string[] = [];
    if (task.planTime) metaParts.push(task.planTime);
    if (task.travelMin > 0) metaParts.push(`+${task.travelMin}m`);
    if (task.planTime && task.reminderMin >= 0) {
      metaParts.push(task.reminderMin === 0 ? 'Rappel' : `-${task.reminderMin}m`);
    }
    if (task.optional) metaParts.push('Facultatif');
    if (!isInbox && task.planDate && task.planDate < todayKey) metaParts.push(formatDayLabel(task.planDate));
    if (task.importance === 3) metaParts.push(IMPORTANCE_LABEL[3]);
    if (hasSteps) metaParts.push(`${doneSteps}/${task.steps.length}`);
    if (lifeMode === 'all' && task.lifeMode === 'pro') metaParts.push('Pro');
    if (task.tags.length > 0) metaParts.push(task.tags.map((t) => `#${t}`).join(' '));

    return (
      <div
        key={task.id}
        draggable={!done}
        onDragStart={(e) => handleDragStart(e, task.id)}
        onDragEnd={() => {
          setDraggedTaskId(null);
          setHoverHour(null);
        }}
        className={`group border-b border-[var(--solo-border)] last:border-b-0 transition-opacity ${
          draggedTaskId === task.id ? 'opacity-40' : ''
        }`}
      >
        <div className="flex items-center gap-2 px-2.5 py-1.5 hover:bg-[var(--solo-surface-subtle)] transition-colors min-w-0">
          {!done && (
            <span
              title="Glisser sur un créneau horaire"
              className="hidden md:flex text-[var(--solo-text-faint)] opacity-0 group-hover:opacity-100 cursor-grab active:cursor-grabbing transition-opacity shrink-0"
            >
              <GripVertical className="w-3 h-3" />
            </span>
          )}

          {/* Crisp Tactile Checkbox (no buggy 3-keyframe spring) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={() => onToggleDone(task.id, isInbox ? undefined : todayKey)}
            aria-label={done ? 'Marquer comme à faire' : 'Terminer la tâche'}
            className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
              done
                ? 'border-[var(--solo-accent)] bg-[var(--solo-accent)] text-[var(--solo-accent-ink)]'
                : task.importance === 3
                  ? 'border-[var(--solo-danger)] hover:bg-[var(--solo-danger-soft)]'
                  : 'border-[var(--solo-border-strong)] hover:border-[var(--solo-accent)]'
            }`}
          >
            {done && <Check className="w-3 h-3 stroke-[2.8]" />}
          </motion.button>

          {/* Dense Content */}
          <button
            type="button"
            onClick={() => onInspectTask(task.id)}
            className="flex-1 min-w-0 text-left"
          >
            <span
              className={`block text-[13px] leading-snug truncate transition-colors ${
                done
                  ? 'line-through text-[var(--solo-text-faint)]'
                  : 'text-[var(--solo-text)] font-medium group-hover:text-[var(--solo-accent)]'
              }`}
            >
              {task.title}
            </span>

            {metaParts.length > 0 && (
              <span className="flex items-center gap-x-1.5 text-[10.5px] leading-tight text-[var(--solo-text-muted)] tabular-nums truncate">
                {metaParts.map((part, idx) => (
                  <span key={`${part}-${idx}`} className="inline-flex items-center gap-1 shrink-0">
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-[var(--solo-text-faint)]">
                        ·
                      </span>
                    )}
                    <span
                      className={
                        part === 'Prioritaire'
                          ? 'text-[var(--solo-danger)] font-medium'
                          : part === task.planTime
                            ? 'font-mono-num text-[var(--solo-accent)]'
                            : ''
                      }
                    >
                      {part}
                    </span>
                  </span>
                ))}
              </span>
            )}
          </button>

          {/* Compact Quick Actions */}
          <div className="flex items-center gap-0.5 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
            {hasSteps && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setExpandedTaskId(expanded ? null : task.id)}
                title="Afficher les étapes"
                className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface-hover)] hover:text-[var(--solo-text)]"
              >
                {expanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </motion.button>
            )}

            {isInbox && !done && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onUpdateTask(task.id, { planDate: todayKey })}
                title="Mettre dans Aujourd’hui"
                aria-label="Mettre dans Aujourd’hui"
                className="w-6 h-6 sm:w-auto sm:px-2 rounded-md inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[var(--solo-accent)] hover:bg-[var(--solo-accent-soft)] whitespace-nowrap"
              >
                <SunMedium className="w-3.5 h-3.5 sm:hidden" />
                <span className="hidden sm:inline">Aujourd’hui</span>
              </motion.button>
            )}

            {!isInbox && !done && task.optional && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onSkipTask(task.id, todayKey)}
                title="Passer pour aujourd’hui"
                aria-label="Passer pour aujourd’hui"
                className="w-6 h-6 sm:w-auto sm:px-1.5 rounded-md inline-flex items-center justify-center text-[11px] text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface-hover)] hover:text-[var(--solo-text)] whitespace-nowrap"
              >
                <ArrowRight className="w-3 h-3 sm:hidden" />
                <span className="hidden sm:inline">Passer</span>
              </motion.button>
            )}

            {!isInbox && !done && !task.optional && task.repeat === 'none' && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onUpdateTask(task.id, { planDate: tomorrowKey, planTime: '' })}
                title="Reporter à demain"
                className="hidden md:inline-flex px-1.5 h-6 rounded-md text-[11px] text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface-hover)] hover:text-[var(--solo-text)] items-center gap-0.5 whitespace-nowrap"
              >
                <span>Demain</span>
                <ArrowRight className="w-2.5 h-2.5" />
              </motion.button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => onDeleteTask(task.id)}
              title="Supprimer"
              aria-label="Supprimer la tâche"
              className="hidden sm:flex w-6 h-6 rounded-md items-center justify-center text-[var(--solo-text-faint)] hover:text-[var(--solo-danger)] hover:bg-[var(--solo-danger-soft)]"
            >
              <Trash2 className="w-3 h-3" />
            </motion.button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {expanded && hasSteps && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="pl-9 pr-3 pb-2 space-y-1">
                {task.steps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => onToggleStep(task.id, step.id)}
                    className="w-full flex items-center gap-2 text-xs py-0.5 text-left text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] min-w-0"
                  >
                    <span
                      className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                        step.done
                          ? 'border-[var(--solo-accent)] bg-[var(--solo-accent)] text-[var(--solo-accent-ink)]'
                          : 'border-[var(--solo-border-strong)]'
                      }`}
                    >
                      {step.done && <Check className="w-2.5 h-2.5 stroke-[2.8]" />}
                    </span>
                    <span
                      className={`truncate ${
                        step.done ? 'line-through text-[var(--solo-text-faint)]' : ''
                      }`}
                    >
                      {step.title}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  const progressPct =
    todayTasks.length > 0 ? Math.round((doneTodayTasks.length / todayTasks.length) * 100) : 0;

  const showingInboxDesktop = listTab === 'inbox';
  const focusActive = timerRunning || timerSeconds !== 25 * 60;

  return (
    <div className="h-full w-full max-w-[1440px] mx-auto flex flex-col px-2 sm:px-3.5 md:px-4 pt-1.5 sm:pt-2.5 pb-[58px] md:pb-3 gap-1.5 sm:gap-2 overflow-hidden min-w-0">
      {/* Row 1: Ultra-Dense Greeting + Inline Focus Chip + Progress */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-0.5 min-w-0">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-[var(--solo-text)] truncate">
            {greeting}
          </h1>
          <span className="hidden md:inline text-[11px] text-[var(--solo-text-muted)] truncate">
            · {formatFullFrenchDate(todayKey)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Inline Focus Pill (zero extra vertical height when idle!) */}
          {focusTask && (
            <div className="solo-btn-secondary rounded-[10px] h-7 pl-2 pr-1 flex items-center gap-1.5">
              <span className="font-mono-num text-[11px] font-medium text-[var(--solo-text)] tabular-nums">
                {formatTimer(timerSeconds)}
              </span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setFocusTaskId(focusTask.id);
                  setTimerRunning((r) => !r);
                }}
                aria-label={timerRunning ? 'Mettre en pause' : `Focus sur ${focusTask.title}`}
                title={timerRunning ? 'Mettre en pause' : `Focus 25 min : ${focusTask.title}`}
                className={`w-5 h-5 rounded-[7px] flex items-center justify-center ${
                  timerRunning
                    ? 'bg-[var(--solo-surface-subtle)] text-[var(--solo-text)]'
                    : 'solo-glass-btn'
                }`}
              >
                {timerRunning ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
              </motion.button>
              {focusActive && (
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(25 * 60);
                  }}
                  aria-label="Réinitialiser"
                  title="Réinitialiser"
                  className="w-5 h-5 rounded-[7px] flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          )}

          {/* Compact Progress */}
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--solo-text-muted)] tabular-nums">
            <span>
              <strong className="font-semibold text-[var(--solo-text)]">
                {doneTodayTasks.length}
              </strong>
              /{todayTasks.length}
            </span>
            <div className="w-10 sm:w-16 h-1.5 rounded-full bg-[var(--solo-surface-subtle)] overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={snappySpring}
                style={{ background: 'var(--solo-btn-bg)' }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Active Focus Banner (ONLY visible when timer is running/paused so idle screen stays super dense) */}
      {focusTask && focusActive && (
        <div className="shrink-0 solo-glass rounded-xl px-2.5 h-8 flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onInspectTask(focusTask.id)}
            className="flex items-center gap-1.5 min-w-0 text-left"
          >
            <span className="text-[11px] font-semibold text-[var(--solo-accent)] shrink-0">
              Focus en cours ·
            </span>
            <span className="text-xs font-medium text-[var(--solo-text)] truncate">
              {focusTask.title}
            </span>
          </button>
        </div>
      )}

      {/* Desktop Capture Bar */}
      <div className="hidden sm:block shrink-0 min-w-0">
        <QuickCapture
          inputRef={quickInputRef}
          defaultDate={todayKey}
          defaultLifeMode={lifeMode === 'pro' ? 'pro' : 'personal'}
          onCreate={onCreateTask}
        />
      </div>

      {/* Mobile Compact 3-Tab Bar with Crisp Notification Pastilles */}
      <div className="md:hidden shrink-0 grid grid-cols-3 gap-0.5 p-0.5 rounded-[11px] solo-segmented">
        {(
          [
            {
              id: 'today',
              label: 'Jour',
              count: openTodayTasks.length + overdueTasks.length,
              urgent: overdueTasks.length > 0,
              icon: SunMedium,
            },
            {
              id: 'timeline',
              label: 'Heures',
              count: scheduledToday.length,
              urgent: false,
              icon: Clock,
            },
            {
              id: 'inbox',
              label: 'Trier',
              count: inboxTasks.length,
              urgent: false,
              icon: Inbox,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mobilePane === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-label={`${tab.label} (${tab.count})`}
              onClick={() => {
                setMobilePane(tab.id);
                if (tab.id === 'today' || tab.id === 'inbox') setListTab(tab.id);
              }}
              className={`h-7 px-1.5 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold rounded-[8px] transition-colors min-w-0 ${
                active
                  ? 'solo-glass-lens text-[var(--solo-text)]'
                  : 'text-[var(--solo-text-muted)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={`shrink-0 scale-[0.9] ${
                    tab.urgent ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                  }`}
                >
                  {tab.count > 99 ? '99+' : tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Viewport-Locked High-Density Cockpit (2 columns starting at md:768px!) */}
      <div className="flex-1 min-h-0 min-w-0 grid grid-cols-1 md:grid-cols-12 gap-2">
        {/* LEFT PANEL: Tasks / Inbox */}
        <section
          aria-label="Liste des tâches"
          className={`md:col-span-7 min-w-0 solo-glass rounded-2xl flex-col min-h-0 overflow-hidden ${
            mobilePane === 'timeline' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Desktop Panel Header */}
          <div
            className={`shrink-0 items-center justify-between px-2.5 h-8 border-b border-[var(--solo-border)] ${
              doneTodayTasks.length > 0 && mobilePane !== 'inbox' ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-[10px] solo-segmented">
              {(
                [
                  {
                    id: 'today',
                    label: 'Aujourd’hui',
                    count: openTodayTasks.length + overdueTasks.length,
                    urgent: overdueTasks.length > 0,
                  },
                  {
                    id: 'inbox',
                    label: 'À trier',
                    count: inboxTasks.length,
                    urgent: false,
                  },
                ] as const
              ).map((t) => {
                const active = listTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setListTab(t.id)}
                    className={`px-2 py-0.5 inline-flex items-center gap-1.5 text-[11px] font-semibold rounded-[7px] transition-colors whitespace-nowrap ${
                      active
                        ? 'solo-glass-lens text-[var(--solo-text)]'
                        : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                    }`}
                  >
                    <span>{t.label}</span>
                    {t.count > 0 && (
                      <span
                        className={`scale-[0.88] ${
                          t.urgent ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <span className="md:hidden text-[11px] font-medium text-[var(--solo-text-muted)]">
              {openTodayTasks.length} à faire
            </span>

            {((!showingInboxDesktop && mobilePane !== 'inbox') || mobilePane === 'today') &&
              doneTodayTasks.length > 0 && (
                <button
                  type="button"
                  onClick={onToggleShowCompleted}
                  className="text-[11px] text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] whitespace-nowrap"
                >
                  {showCompleted
                    ? `Masquer faites (${doneTodayTasks.length})`
                    : `Voir faites (${doneTodayTasks.length})`}
                </button>
              )}
          </div>

          {/* Slim Overdue Banner */}
          {overdueTasks.length > 0 && !showingInboxDesktop && mobilePane !== 'inbox' && (
            <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[var(--solo-danger-soft)] border-b border-[var(--solo-border)] text-[11px]">
              <span className="font-medium text-[var(--solo-danger)] truncate">
                {overdueTasks.length} en retard
              </span>
              <button
                type="button"
                onClick={() =>
                  overdueTasks.forEach((t) => onUpdateTask(t.id, { planDate: todayKey }))
                }
                className="font-semibold text-[var(--solo-danger)] hover:underline whitespace-nowrap shrink-0"
              >
                Ramener ici
              </button>
            </div>
          )}

          {/* Internal Scrollable List Body (strict overflow-x-hidden) */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden solo-scroll">
            {mobilePane === 'inbox' || showingInboxDesktop ? (
              inboxTasks.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center px-4 text-center">
                  <p className="font-display text-sm font-semibold text-[var(--solo-text)]">
                    Boîte vide.
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--solo-text-muted)]">
                    Les tâches sans date apparaissent ici.
                  </p>
                </div>
              ) : (
                inboxTasks.map((t) => renderTaskRow(t, true))
              )
            ) : openTodayTasks.length === 0 &&
              overdueTasks.length === 0 &&
              (!showCompleted || doneTodayTasks.length === 0) ? (
              <div className="h-full flex flex-col items-center justify-center px-4 text-center">
                <p className="font-display text-sm font-semibold text-[var(--solo-text)]">
                  {doneTodayTasks.length > 0 ? 'Journée bouclée.' : 'Rien de prévu.'}
                </p>
                <p className="mt-0.5 text-xs text-[var(--solo-text-muted)]">
                  {doneTodayTasks.length > 0
                    ? 'Toutes tes tâches du jour sont cochées.'
                    : 'Appuie sur + en bas pour ajouter une tâche.'}
                </p>
              </div>
            ) : (
              <>
                {overdueTasks.map((t) => renderTaskRow(t))}
                {openTodayTasks.map((t) => renderTaskRow(t))}
                {showCompleted && doneTodayTasks.map((t) => renderTaskRow(t))}
              </>
            )}
          </div>
        </section>

        {/* RIGHT PANEL: Dense Interactive Day Timeline */}
        <section
          aria-label="Déroulé du jour"
          className={`md:col-span-5 min-w-0 solo-glass rounded-2xl flex-col min-h-0 overflow-hidden ${
            mobilePane === 'timeline' ? 'flex' : 'hidden md:flex'
          }`}
        >
          <div className="hidden md:flex shrink-0 items-center justify-between px-2.5 h-8 border-b border-[var(--solo-border)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Clock className="w-3.5 h-3.5 text-[var(--solo-accent)] shrink-0" />
              <h2 className="font-display text-xs font-semibold text-[var(--solo-text)] truncate">
                Déroulé
              </h2>
            </div>
            <span className="text-[10.5px] text-[var(--solo-text-faint)] whitespace-nowrap">
              Touche / glisse
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden solo-scroll divide-y divide-[var(--solo-border)]">
            {hours.map((hour) => {
              const hourStr = `${String(hour).padStart(2, '0')}:00`;
              const slotTasks = scheduledToday.filter((t) => {
                const h = Number(t.planTime.split(':')[0]);
                return h === hour;
              });
              const isCurrentHour = Math.floor(nowMinutes / 60) === hour;
              const isDropTarget = hoverHour === hour;
              const isAddingHere = inlineHourSlot === hour;

              return (
                <div
                  key={hour}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (hoverHour !== hour) setHoverHour(hour);
                  }}
                  onDragLeave={() => {
                    if (hoverHour === hour) setHoverHour(null);
                  }}
                  onDrop={(e) => handleDropOnHour(e, hour)}
                  className={`group flex items-stretch min-h-[28px] transition-colors min-w-0 ${
                    isDropTarget ? 'bg-[var(--solo-accent-soft)]' : ''
                  }`}
                >
                  <div className="w-11 shrink-0 px-1.5 py-1 text-right border-r border-[var(--solo-border)]">
                    <span
                      className={`font-mono-num text-[10.5px] tabular-nums ${
                        isCurrentHour
                          ? 'text-[var(--solo-accent)] font-semibold'
                          : 'text-[var(--solo-text-faint)]'
                      }`}
                    >
                      {hourStr}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 px-1.5 py-0.5 flex flex-col justify-center gap-0.5">
                    {slotTasks.map((task) => {
                      const done = isTaskDoneOnDay(task, todayKey);
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          className={`flex items-center justify-between gap-1 px-2 py-0.5 rounded-lg border text-[11.5px] transition-colors min-w-0 ${
                            done
                              ? 'border-[var(--solo-border)] bg-[var(--solo-surface-subtle)] text-[var(--solo-text-faint)] line-through'
                              : 'border-[var(--solo-border)] bg-[var(--solo-accent-soft)] text-[var(--solo-text)] hover:border-[var(--solo-accent)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onInspectTask(task.id)}
                            className="flex-1 min-w-0 text-left truncate font-medium"
                          >
                            <span className="font-mono-num text-[10.5px] text-[var(--solo-accent)] mr-1">
                              {task.planTime}
                            </span>
                            {task.title}
                          </button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.85 }}
                            onClick={() => onToggleDone(task.id, todayKey)}
                            aria-label="Terminer"
                            className="w-5 h-5 rounded flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-accent)] shrink-0"
                          >
                            <Check className="w-3 h-3" />
                          </motion.button>
                        </div>
                      );
                    })}

                    {isAddingHere ? (
                      <form
                        onSubmit={(e) => handleInlineSlotSubmit(e, hour)}
                        className="flex items-center gap-1.5 min-w-0"
                      >
                        <input
                          autoFocus
                          type="text"
                          value={inlineSlotTitle}
                          onChange={(e) => setInlineSlotTitle(e.target.value)}
                          onBlur={() => {
                            if (!inlineSlotTitle.trim()) setInlineHourSlot(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setInlineHourSlot(null);
                              setInlineSlotTitle('');
                            }
                          }}
                          placeholder={`Ajouter à ${hourStr}…`}
                          className="flex-1 min-w-0 text-xs bg-transparent text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none py-0.5"
                        />
                        <button
                          type="submit"
                          className="px-2 py-0.5 rounded-md text-[11px] font-medium text-[var(--solo-accent)] bg-[var(--solo-accent-soft)] whitespace-nowrap shrink-0"
                        >
                          OK
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setInlineHourSlot(hour);
                          setInlineSlotTitle('');
                        }}
                        className={`w-full text-left text-[11px] text-[var(--solo-text-faint)] hover:text-[var(--solo-accent)] py-0.5 flex items-center gap-1 transition-opacity ${
                          slotTasks.length > 0
                            ? 'opacity-0 group-hover:opacity-100 h-4'
                            : 'opacity-65 md:opacity-0 md:group-hover:opacity-100'
                        }`}
                      >
                        <Plus className="w-3 h-3 shrink-0" />
                        <span className="truncate">{hourStr}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
