import { CalendarCheck, Check, ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { DragEvent, FormEvent, useMemo, useState } from 'react';
import { LifeMode, SoloTask } from '../types/solo';
import {
  addDays,
  formatFullFrenchDate,
  formatMonthYear,
  fromDayKey,
  getMonthGrid,
  getWeekDays,
  isTaskDoneOnDay,
  taskOccursOnDay,
  toDayKey,
} from '../utils/dateUtils';
import { ParsedQuickInput, parseQuickCapture } from '../utils/quickParse';
import { exportTasksToIcs } from '../utils/reminders';

interface CalendarViewProps {
  tasks: SoloTask[];
  lifeMode: LifeMode;
  onCreateTask: (parsed: ParsedQuickInput) => void;
  onToggleDone: (taskId: string, dayKey?: string) => void;
  onUpdateTask: (taskId: string, patch: Partial<SoloTask>) => void;
  onInspectTask: (taskId: string) => void;
}

const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

export function CalendarView({
  tasks,
  lifeMode,
  onCreateTask,
  onToggleDone,
  onUpdateTask,
  onInspectTask,
}: CalendarViewProps) {
  const todayKey = toDayKey();
  const [viewMode, setViewMode] = useState<'week' | 'month' | 'year'>('week');
  const [anchorKey, setAnchorKey] = useState<string>(todayKey);
  const [selectedMobileDay, setSelectedMobileDay] = useState<string>(todayKey);
  const [addingDay, setAddingDay] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [hoverDay, setHoverDay] = useState<string | null>(null);

  const filteredTasks = useMemo(
    () => tasks.filter((t) => lifeMode === 'all' || t.lifeMode === lifeMode),
    [tasks, lifeMode]
  );

  const anchorDate = fromDayKey(anchorKey);
  const weekDays = useMemo(() => getWeekDays(anchorKey), [anchorKey]);
  const monthGrid = useMemo(
    () => getMonthGrid(anchorDate.getFullYear(), anchorDate.getMonth()),
    [anchorDate]
  );

  const activeMobileDay = weekDays.includes(selectedMobileDay) ? selectedMobileDay : weekDays[0];

  const navigatePrev = () => {
    if (viewMode === 'week') {
      const next = addDays(anchorKey, -7);
      setAnchorKey(next);
      setSelectedMobileDay(next);
    } else if (viewMode === 'month') {
      const d = fromDayKey(anchorKey);
      d.setMonth(d.getMonth() - 1);
      setAnchorKey(toDayKey(d));
    } else {
      const d = fromDayKey(anchorKey);
      d.setFullYear(d.getFullYear() - 1);
      setAnchorKey(toDayKey(d));
    }
  };

  const navigateNext = () => {
    if (viewMode === 'week') {
      const next = addDays(anchorKey, 7);
      setAnchorKey(next);
      setSelectedMobileDay(next);
    } else if (viewMode === 'month') {
      const d = fromDayKey(anchorKey);
      d.setMonth(d.getMonth() + 1);
      setAnchorKey(toDayKey(d));
    } else {
      const d = fromDayKey(anchorKey);
      d.setFullYear(d.getFullYear() + 1);
      setAnchorKey(toDayKey(d));
    }
  };

  const handleInlineAdd = (e: FormEvent, dayKey: string) => {
    e.preventDefault();
    if (!draftTitle.trim()) {
      setAddingDay(null);
      return;
    }
    const parsed = parseQuickCapture(draftTitle, {
      defaultDate: dayKey,
      defaultLifeMode: lifeMode === 'pro' ? 'pro' : 'personal',
    });
    onCreateTask({ ...parsed, planDate: dayKey });
    setDraftTitle('');
    setAddingDay(null);
  };

  const handleDropOnDay = (e: DragEvent, targetDayKey: string) => {
    e.preventDefault();
    const id = draggedTaskId || e.dataTransfer.getData('text/plain');
    setDraggedTaskId(null);
    setHoverDay(null);
    if (!id) return;
    onUpdateTask(id, { planDate: targetDayKey });
  };

  const getTasksForDay = (dayKey: string) =>
    filteredTasks
      .filter((t) => taskOccursOnDay(t, dayKey))
      .sort((a, b) => (a.planTime || '99:99').localeCompare(b.planTime || '99:99'));

  const headerTitle =
    viewMode === 'week'
      ? `${fromDayKey(weekDays[0]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${fromDayKey(weekDays[6]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`
      : viewMode === 'month'
        ? formatMonthYear(anchorDate.getFullYear(), anchorDate.getMonth())
        : `${anchorDate.getFullYear()}`;

  const yearMonthCounts = useMemo(() => {
    const year = anchorDate.getFullYear();
    return MONTH_NAMES.map((_, mIdx) => {
      const prefix = `${year}-${String(mIdx + 1).padStart(2, '0')}`;
      return filteredTasks.filter((t) => t.planDate && t.planDate.startsWith(prefix)).length;
    });
  }, [filteredTasks, anchorDate]);

  const mobileDayTasks = getTasksForDay(activeMobileDay);

  return (
    <div className="h-full w-full max-w-[1440px] mx-auto flex flex-col px-2 sm:px-3.5 md:px-4 pt-1.5 sm:pt-2.5 pb-[58px] md:pb-3 gap-1.5 sm:gap-2 overflow-hidden min-w-0">
      {/* Ultra-Compact Responsive Header (fits 320px without horizontal overflow) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-[var(--solo-text)] shrink-0">
            Agenda
          </h1>
          <p className="text-[11px] sm:text-xs text-[var(--solo-text-muted)] capitalize truncate">
            {headerTitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 max-w-full">
          <div className="solo-btn-secondary flex items-center rounded-[10px] overflow-hidden shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={navigatePrev}
              aria-label="Période précédente"
              className="w-7 h-7 flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </motion.button>
            <button
              type="button"
              onClick={() => {
                setAnchorKey(todayKey);
                setSelectedMobileDay(todayKey);
              }}
              aria-label="Aujourd’hui"
              title="Revenir à aujourd’hui"
              className="w-7 sm:w-auto sm:px-2.5 h-7 inline-flex items-center justify-center text-[11px] font-medium text-[var(--solo-text)] border-x border-[var(--solo-border)] whitespace-nowrap"
            >
              <CalendarCheck className="w-3.5 h-3.5 sm:hidden text-[var(--solo-accent)]" />
              <span className="hidden sm:inline">Aujourd’hui</span>
            </button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={navigateNext}
              aria-label="Période suivante"
              className="w-7 h-7 flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>

          <div className="solo-segmented flex items-center p-0.5 rounded-[11px] shrink-0">
            {(
              [
                { id: 'week', label: 'Semaine', short: '7j' },
                { id: 'month', label: 'Mois', short: 'Mois' },
                { id: 'year', label: 'Année', short: 'An' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setViewMode(opt.id)}
                className={`px-2 h-6 text-[11px] font-medium rounded-[8px] transition-colors whitespace-nowrap ${
                  viewMode === opt.id
                    ? 'solo-glass-lens text-[var(--solo-text)]'
                    : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                }`}
              >
                <span className="sm:hidden">{opt.short}</span>
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            ))}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => exportTasksToIcs(tasks)}
            aria-label="Exporter l’agenda (.ics)"
            title="Exporter l’agenda sur 12 mois (.ics)"
            className="inline-flex items-center justify-center gap-1 w-7 sm:w-auto sm:px-2.5 h-7 rounded-[10px] solo-btn-secondary text-[11px] font-medium hover:text-[var(--solo-accent)] whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">.ics</span>
          </motion.button>
        </div>
      </div>

      {/* WEEK VIEW */}
      {viewMode === 'week' ? (
        <>
          {/* Mobile (<768px) Zero-Scroll Compact 7-Day Strip + Focused Day Card */}
          <div className="md:hidden flex-1 min-h-0 min-w-0 flex flex-col gap-1.5">
            <div className="shrink-0 solo-glass rounded-xl p-1 grid grid-cols-7 gap-0.5">
              {weekDays.map((dayKey, index) => {
                const d = fromDayKey(dayKey);
                const selected = dayKey === activeMobileDay;
                const isToday = dayKey === todayKey;
                const count = getTasksForDay(dayKey).length;
                return (
                  <motion.button
                    key={dayKey}
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setSelectedMobileDay(dayKey)}
                    className={`min-w-0 flex flex-col items-center justify-center py-1 rounded-[10px] transition-colors ${
                      selected
                        ? 'solo-glass-btn'
                        : isToday
                          ? 'text-[var(--solo-accent)] bg-[var(--solo-accent-soft)]'
                          : 'text-[var(--solo-text-muted)]'
                    }`}
                  >
                    <span className="text-[9px] font-medium leading-tight">
                      {WEEKDAY_SHORT[index]}
                    </span>
                    <span className="font-mono-num text-xs font-bold tabular-nums leading-tight">
                      {d.getDate()}
                    </span>
                    <span
                      className={`font-mono-num text-[9px] leading-none tabular-nums ${
                        selected
                          ? 'opacity-85'
                          : count > 0
                            ? 'text-[var(--solo-accent)]'
                            : 'opacity-0'
                      }`}
                    >
                      {count > 0 ? count : '·'}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <div className="flex-1 min-h-0 min-w-0 solo-glass rounded-2xl flex flex-col overflow-hidden">
              <div className="shrink-0 px-3 h-8 border-b border-[var(--solo-border)] flex items-center justify-between gap-2">
                <h2 className="font-display text-xs font-semibold text-[var(--solo-text)] truncate">
                  {formatFullFrenchDate(activeMobileDay)}
                </h2>
                <span className="font-mono-num text-[11px] text-[var(--solo-text-faint)] tabular-nums shrink-0">
                  {mobileDayTasks.length}
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden solo-scroll divide-y divide-[var(--solo-border)]">
                {mobileDayTasks.length === 0 ? (
                  <div className="h-full flex items-center justify-center px-4 text-center text-xs text-[var(--solo-text-muted)]">
                    Journée libre. Ajoute un élément ci-dessous.
                  </div>
                ) : (
                  mobileDayTasks.map((task) => {
                    const done = isTaskDoneOnDay(task, activeMobileDay);
                    return (
                      <div key={task.id} className="flex items-center gap-2 px-2.5 py-1.5 min-w-0">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.85 }}
                          onClick={() => onToggleDone(task.id, activeMobileDay)}
                          aria-label="Terminer"
                          className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 ${
                            done
                              ? 'border-[var(--solo-accent)] bg-[var(--solo-accent)] text-[var(--solo-accent-ink)]'
                              : 'border-[var(--solo-border-strong)]'
                          }`}
                        >
                          {done && <Check className="w-3 h-3 stroke-[2.6]" />}
                        </motion.button>
                        <button
                          type="button"
                          onClick={() => onInspectTask(task.id)}
                          className="flex-1 min-w-0 text-left flex items-baseline gap-1.5"
                        >
                          {task.planTime && (
                            <span className="font-mono-num text-[11px] text-[var(--solo-accent)] shrink-0">
                              {task.planTime}
                            </span>
                          )}
                          <span
                            className={`text-[13px] font-medium truncate ${
                              done
                                ? 'line-through text-[var(--solo-text-faint)]'
                                : 'text-[var(--solo-text)]'
                            }`}
                          >
                            {task.title}
                          </span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={(e) => handleInlineAdd(e, activeMobileDay)}
                className="shrink-0 p-1.5 border-t border-[var(--solo-border)] flex items-center gap-1.5 min-w-0"
              >
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Ajouter ce jour (ex. 16h Sport)…"
                  className="flex-1 min-w-0 solo-field placeholder:text-[var(--solo-text-faint)]"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.92 }}
                  aria-label="Ajouter à ce jour"
                  title="Ajouter"
                  className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 solo-glass-btn"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                </motion.button>
              </form>
            </div>
          </div>

          {/* Desktop & Tablet (md+) 7-Column Grid Locked to Viewport with strict min-w-0 */}
          <div className="hidden md:grid md:grid-cols-7 flex-1 min-h-0 min-w-0 solo-glass rounded-2xl overflow-hidden divide-x divide-[var(--solo-border)]">
            {weekDays.map((dayKey, index) => {
              const d = fromDayKey(dayKey);
              const isToday = dayKey === todayKey;
              const dayTasks = getTasksForDay(dayKey);
              const isDrop = hoverDay === dayKey;
              const isAdding = addingDay === dayKey;

              return (
                <div
                  key={dayKey}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (hoverDay !== dayKey) setHoverDay(dayKey);
                  }}
                  onDragLeave={() => {
                    if (hoverDay === dayKey) setHoverDay(null);
                  }}
                  onDrop={(e) => handleDropOnDay(e, dayKey)}
                  className={`flex flex-col min-h-0 min-w-0 overflow-hidden transition-colors ${
                    isDrop ? 'bg-[var(--solo-accent-soft)]' : ''
                  }`}
                >
                  <div
                    className={`shrink-0 px-2 py-1.5 border-b border-[var(--solo-border)] flex items-baseline justify-between gap-1 min-w-0 ${
                      isToday ? 'bg-[var(--solo-accent-soft)]' : ''
                    }`}
                  >
                    <span
                      className={`text-[11px] font-medium truncate ${
                        isToday ? 'text-[var(--solo-accent)]' : 'text-[var(--solo-text-muted)]'
                      }`}
                    >
                      {WEEKDAY_SHORT[index]}
                    </span>
                    <span
                      className={`font-mono-num text-xs font-semibold tabular-nums shrink-0 ${
                        isToday ? 'text-[var(--solo-accent)]' : 'text-[var(--solo-text)]'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden solo-scroll p-1.5 space-y-1">
                    {dayTasks.map((task) => {
                      const done = isTaskDoneOnDay(task, dayKey);
                      return (
                        <div
                          key={task.id}
                          draggable={task.repeat === 'none'}
                          onDragStart={(e) => {
                            setDraggedTaskId(task.id);
                            e.dataTransfer.setData('text/plain', task.id);
                          }}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setHoverDay(null);
                          }}
                          className={`group flex items-start gap-1.5 px-1.5 py-1 rounded-lg border transition-colors min-w-0 ${
                            done
                              ? 'border-transparent bg-[var(--solo-surface-subtle)] text-[var(--solo-text-faint)]'
                              : 'border-[var(--solo-border)] bg-[var(--solo-surface)]/80 hover:border-[var(--solo-accent)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleDone(task.id, dayKey)}
                            aria-label="Terminer"
                            className={`mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                              done
                                ? 'border-[var(--solo-accent)] bg-[var(--solo-accent)] text-[var(--solo-accent-ink)]'
                                : 'border-[var(--solo-border-strong)] hover:border-[var(--solo-accent)]'
                            }`}
                          >
                            {done && <Check className="w-2.5 h-2.5 stroke-[2.8]" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onInspectTask(task.id)}
                            className="flex-1 min-w-0 text-left"
                          >
                            {task.planTime && (
                              <span className="block font-mono-num text-[10px] text-[var(--solo-accent)] leading-tight">
                                {task.planTime}
                              </span>
                            )}
                            <span
                              className={`block text-[11.5px] leading-snug break-words ${
                                done ? 'line-through' : 'text-[var(--solo-text)] font-medium'
                              }`}
                            >
                              {task.title}
                            </span>
                          </button>
                        </div>
                      );
                    })}

                    {isAdding ? (
                      <form onSubmit={(e) => handleInlineAdd(e, dayKey)} className="pt-0.5">
                        <input
                          autoFocus
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onBlur={() => {
                            if (!draftTitle.trim()) setAddingDay(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setAddingDay(null);
                              setDraftTitle('');
                            }
                          }}
                          placeholder="15h Appel…"
                          className="w-full min-w-0 px-1.5 py-1 text-[11px] rounded-md border border-[var(--solo-accent)] bg-[var(--solo-surface)] text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none"
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingDay(dayKey);
                          setDraftTitle('');
                        }}
                        className="w-full flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] text-[var(--solo-text-faint)] hover:text-[var(--solo-accent)] hover:bg-[var(--solo-surface-subtle)] transition-colors"
                      >
                        <Plus className="w-3 h-3 shrink-0" />
                        <span className="truncate">Ajouter</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : viewMode === 'month' ? (
        /* MONTH VIEW — 6 equal rows filling viewport cleanly with ZERO horizontal/vertical scroll */
        <div className="flex-1 min-h-0 min-w-0 solo-glass rounded-2xl flex flex-col overflow-hidden">
          <div className="shrink-0 grid grid-cols-7 border-b border-[var(--solo-border)] bg-[var(--solo-surface-subtle)]">
            {WEEKDAY_SHORT.map((name) => (
              <div
                key={name}
                className="min-w-0 px-1 py-1.5 text-[11px] font-medium text-[var(--solo-text-muted)] text-center truncate"
              >
                {name}
              </div>
            ))}
          </div>

          <div className="flex-1 min-h-0 min-w-0 grid grid-cols-7 grid-rows-6 divide-x divide-y divide-[var(--solo-border)]">
            {monthGrid.map(({ dayKey, inMonth }) => {
              const d = fromDayKey(dayKey);
              const isToday = dayKey === todayKey;
              const dayTasks = getTasksForDay(dayKey);
              const isAdding = addingDay === dayKey;

              return (
                <div
                  key={dayKey}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (hoverDay !== dayKey) setHoverDay(dayKey);
                  }}
                  onDrop={(e) => handleDropOnDay(e, dayKey)}
                  onClick={() => {
                    if (window.innerWidth < 768) {
                      setAnchorKey(dayKey);
                      setSelectedMobileDay(dayKey);
                      setViewMode('week');
                    }
                  }}
                  className={`group min-w-0 min-h-0 p-1 sm:p-1.5 flex flex-col gap-0.5 overflow-hidden transition-colors ${
                    !inMonth ? 'opacity-45' : ''
                  } ${hoverDay === dayKey ? 'bg-[var(--solo-accent-soft)]' : ''}`}
                >
                  <div className="flex items-center justify-between shrink-0 min-w-0">
                    <span
                      className={`font-mono-num text-[11px] tabular-nums ${
                        isToday
                          ? 'text-[var(--solo-accent)] font-bold'
                          : 'text-[var(--solo-text-muted)]'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAddingDay(dayKey);
                        setDraftTitle('');
                      }}
                      aria-label={`Ajouter le ${dayKey}`}
                      className="hidden sm:flex w-4 h-4 rounded items-center justify-center text-[var(--solo-text-faint)] opacity-0 group-hover:opacity-100 hover:text-[var(--solo-accent)]"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="sm:hidden mt-auto">
                    {dayTasks.length > 0 && (
                      <span className="font-mono-num text-[10px] font-semibold text-[var(--solo-accent)] tabular-nums">
                        {dayTasks.length}
                      </span>
                    )}
                  </div>

                  <div className="hidden sm:block space-y-0.5 flex-1 min-h-0 min-w-0 overflow-hidden">
                    {dayTasks.slice(0, 2).map((task) => {
                      const done = isTaskDoneOnDay(task, dayKey);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectTask(task.id);
                          }}
                          className={`w-full text-left px-1 py-0.5 rounded text-[10.5px] leading-tight truncate transition-colors ${
                            done
                              ? 'text-[var(--solo-text-faint)] line-through'
                              : 'bg-[var(--solo-accent-soft)] text-[var(--solo-text)] hover:text-[var(--solo-accent)]'
                          }`}
                        >
                          {task.planTime ? `${task.planTime} ` : ''}
                          {task.title}
                        </button>
                      );
                    })}
                    {dayTasks.length > 2 && (
                      <p className="px-1 text-[9.5px] text-[var(--solo-text-faint)] tabular-nums">
                        +{dayTasks.length - 2}
                      </p>
                    )}

                    {isAdding && (
                      <form onSubmit={(e) => handleInlineAdd(e, dayKey)}>
                        <input
                          autoFocus
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onBlur={() => {
                            if (!draftTitle.trim()) setAddingDay(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setAddingDay(null);
                              setDraftTitle('');
                            }
                          }}
                          placeholder="Ajouter…"
                          className="w-full min-w-0 px-1 py-0.5 text-[10.5px] rounded border border-[var(--solo-accent)] bg-[var(--solo-surface)] text-[var(--solo-text)] focus:outline-none"
                        />
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* YEAR VIEW — 12 months grid fitting viewport cleanly with ZERO scroll */
        <div className="flex-1 min-h-0 min-w-0 grid grid-cols-3 md:grid-cols-4 grid-rows-4 md:grid-rows-3 gap-1.5 sm:gap-2 overflow-hidden">
          {MONTH_NAMES.map((name, mIdx) => {
            const count = yearMonthCounts[mIdx];
            const isCurrentMonth =
              anchorDate.getFullYear() === new Date().getFullYear() &&
              mIdx === new Date().getMonth();
            return (
              <motion.button
                key={name}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  const target = `${anchorDate.getFullYear()}-${String(mIdx + 1).padStart(2, '0')}-01`;
                  setAnchorKey(target);
                  setViewMode('month');
                }}
                className={`min-w-0 min-h-0 solo-glass rounded-xl p-2 sm:p-3 text-left flex flex-col justify-between transition-colors hover:border-[var(--solo-accent)] overflow-hidden ${
                  isCurrentMonth ? 'ring-1 ring-[var(--solo-accent)]' : ''
                }`}
              >
                <div className="flex items-baseline justify-between gap-1 min-w-0">
                  <span
                    className={`font-display text-xs sm:text-sm font-semibold truncate ${
                      isCurrentMonth ? 'text-[var(--solo-accent)]' : 'text-[var(--solo-text)]'
                    }`}
                  >
                    {name}
                  </span>
                  <span className="font-mono-num text-[10px] text-[var(--solo-text-faint)] tabular-nums shrink-0">
                    {String(mIdx + 1).padStart(2, '0')}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--solo-text-muted)] tabular-nums truncate">
                  {count === 0 ? 'Libre' : count === 1 ? '1 élément' : `${count} éléments`}
                </p>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}
