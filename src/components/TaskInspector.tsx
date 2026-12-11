import { Bell, Car, Check, ExternalLink, MapPin, Plus, Repeat, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FormEvent, useState } from 'react';
import { uid } from '../store/useSoloStore';
import { RepeatRule, SoloTask, TaskImportance, TaskLifeMode } from '../types/solo';
import { addDays, toDayKey } from '../utils/dateUtils';
import { sheetSpring, snappySpring } from '../utils/motion';
import { getGoogleMapsDirectionsUrl } from '../utils/reminders';
import { useSheetDrag } from '../utils/useSheetDrag';

interface TaskInspectorProps {
  task: SoloTask | null;
  onClose: () => void;
  onUpdate: (taskId: string, patch: Partial<SoloTask>) => void;
  onToggleDone: (taskId: string) => void;
  onDelete: (taskId: string) => void;
}

const REPEAT_OPTIONS: { value: RepeatRule; label: string }[] = [
  { value: 'none', label: 'Une seule fois' },
  { value: 'daily', label: 'Tous les jours' },
  { value: 'weekdays', label: 'Du lundi au vendredi' },
  { value: 'weekly', label: 'Toutes les semaines' },
  { value: 'monthly', label: 'Tous les mois' },
];

const REMINDER_OPTIONS = [
  { value: -1, label: 'Aucun rappel' },
  { value: 0, label: 'À l’heure pile' },
  { value: 10, label: '10 min avant' },
  { value: 15, label: '15 min avant' },
  { value: 30, label: '30 min avant' },
  { value: 60, label: '1 heure avant' },
];

const TRAVEL_OPTIONS = [
  { value: 0, label: 'Aucun trajet' },
  { value: 10, label: '10 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
  { value: 60, label: '1 heure' },
];

export function TaskInspector({
  task,
  onClose,
  onUpdate,
  onToggleDone,
  onDelete,
}: TaskInspectorProps) {
  const [newStep, setNewStep] = useState('');
  const [newTag, setNewTag] = useState('');

  const { dragY, backdropOpacity, isDragging, handleProps } = useSheetDrag({
    open: Boolean(task),
    onClose,
  });

  const todayKey = toDayKey();
  const tomorrowKey = addDays(todayKey, 1);
  const nextWeekKey = addDays(todayKey, 7);

  const handleAddStep = (e: FormEvent) => {
    e.preventDefault();
    if (!task || !newStep.trim()) return;
    onUpdate(task.id, {
      steps: [...task.steps, { id: uid('s'), title: newStep.trim(), done: false }],
    });
    setNewStep('');
  };

  const handleAddTag = (e: FormEvent) => {
    e.preventDefault();
    if (!task) return;
    const clean = newTag.trim().toLowerCase().replace(/^#/, '');
    if (!clean || task.tags.includes(clean)) {
      setNewTag('');
      return;
    }
    onUpdate(task.id, { tags: [...task.tags, clean] });
    setNewTag('');
  };

  return (
    <AnimatePresence>
      {task && (
        <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end">
          {/* Backdrop (fades smoothly while dragging down) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            style={{ opacity: backdropOpacity }}
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Mobile Bottom Sheet / Desktop Right Drawer */}
          <motion.aside
            role="dialog"
            aria-label="Détails de la tâche"
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.9 }}
            transition={sheetSpring}
            style={{ y: dragY }}
            className="relative z-10 w-full md:max-w-[430px] max-h-[88vh] md:max-h-none md:h-full solo-glass-elevated rounded-t-3xl md:rounded-none md:border-y-0 md:border-r-0 flex flex-col overflow-hidden"
          >
            {/* Draggable Top Handle + Header Bar (grab anywhere on bar/header to pull down & dismiss) */}
            <div
              {...handleProps}
              className="shrink-0 touch-none select-none cursor-grab active:cursor-grabbing border-b border-[var(--solo-border)]"
            >
              {/* Tactile Grab Bar */}
              <div
                aria-label="Glisser vers le bas pour fermer"
                title="Glisser vers le bas pour fermer"
                className="pt-2.5 pb-1 flex justify-center"
              >
                <span
                  className={`h-1 rounded-full transition-all duration-150 ${
                    isDragging
                      ? 'w-14 bg-[var(--solo-accent)]'
                      : 'w-10 bg-[var(--solo-border-strong)]'
                  }`}
                />
              </div>

              {/* Compact Top Bar */}
              <div className="flex items-center justify-between px-4 h-10">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onToggleDone(task.id)}
                  className={`inline-flex items-center gap-1.5 px-3 h-7 rounded-[10px] text-xs font-medium ${
                    task.state === 'completed'
                      ? 'solo-btn-secondary-active'
                      : 'solo-btn-secondary'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{task.state === 'completed' ? 'Terminée' : 'Terminer'}</span>
                </motion.button>

                <div className="flex items-center gap-1">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => {
                      onDelete(task.id);
                      onClose();
                    }}
                    aria-label="Supprimer la tâche"
                    title="Supprimer"
                    className="w-7 h-7 rounded-[10px] flex items-center justify-center solo-btn-secondary text-[var(--solo-text-muted)] hover:text-[var(--solo-danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={onClose}
                    aria-label="Fermer"
                    title="Fermer"
                    className="w-7 h-7 rounded-[10px] flex items-center justify-center solo-btn-secondary text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Compact Scrollable Body */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden solo-scroll px-4 py-3.5 space-y-3.5 pb-safe">
              {/* Title & Description */}
              <div className="space-y-1">
                <input
                  type="text"
                  value={task.title}
                  onChange={(e) => onUpdate(task.id, { title: e.target.value })}
                  placeholder="Titre…"
                  className="w-full bg-transparent font-display text-lg font-bold text-[var(--solo-text)] focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={task.description}
                  onChange={(e) => onUpdate(task.id, { description: e.target.value })}
                  placeholder="Ajouter une note ou du contexte…"
                  className="w-full bg-transparent text-xs leading-relaxed text-[var(--solo-text-muted)] focus:text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none resize-none"
                />
              </div>

              {/* Schedule Section */}
              <div className="space-y-2.5 pt-3 border-t border-[var(--solo-border)]">
                <p className="text-[11px] font-medium text-[var(--solo-text-muted)]">
                  Planification &amp; rappels
                </p>

                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: 'Aujourd’hui', value: todayKey },
                    { label: 'Demain', value: tomorrowKey },
                    { label: '+7j', value: nextWeekKey },
                    { label: 'À trier', value: '' },
                  ].map((opt) => {
                    const selected = task.planDate === opt.value;
                    return (
                      <motion.button
                        key={opt.label}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() =>
                          onUpdate(task.id, {
                            planDate: opt.value,
                            planTime: opt.value ? task.planTime : '',
                          })
                        }
                        className={`min-w-0 px-1.5 h-7 rounded-[10px] text-[11px] font-medium truncate ${
                          selected ? 'solo-btn-secondary-active' : 'solo-btn-secondary text-[var(--solo-text-muted)]'
                        }`}
                      >
                        {opt.label}
                      </motion.button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-0.5">
                    <span className="text-[11px] text-[var(--solo-text-faint)]">Date</span>
                    <input
                      type="date"
                      value={task.planDate}
                      onChange={(e) => onUpdate(task.id, { planDate: e.target.value })}
                      className="w-full solo-field font-mono-num"
                    />
                  </label>

                  <label className="block space-y-0.5">
                    <span className="text-[11px] text-[var(--solo-text-faint)]">Heure</span>
                    <input
                      type="time"
                      value={task.planTime}
                      onChange={(e) =>
                        onUpdate(task.id, {
                          planTime: e.target.value,
                          planDate: task.planDate || (e.target.value ? todayKey : ''),
                          reminderMin:
                            e.target.value && task.reminderMin < 0 ? 15 : task.reminderMin,
                        })
                      }
                      className="w-full solo-field font-mono-num"
                    />
                  </label>
                </div>

                {/* Reminder Lead Time */}
                <label className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-[var(--solo-text-muted)]">
                    <Bell className="w-3.5 h-3.5" />
                    <span>Rappel</span>
                  </span>
                  <select
                    value={task.reminderMin}
                    onChange={(e) => onUpdate(task.id, { reminderMin: Number(e.target.value) })}
                    className="solo-field min-w-[144px]"
                  >
                    {REMINDER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Travel Time Estimate */}
                <label className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-[var(--solo-text-muted)]">
                    <Car className="w-3.5 h-3.5" />
                    <span>Trajet estimé</span>
                  </span>
                  <select
                    value={task.travelMin}
                    onChange={(e) => onUpdate(task.id, { travelMin: Number(e.target.value) })}
                    className="solo-field min-w-[144px]"
                  >
                    {TRAVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Recurrence */}
                <label className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-[var(--solo-text-muted)]">
                    <Repeat className="w-3.5 h-3.5" />
                    <span>Répétition</span>
                  </span>
                  <select
                    value={task.repeat}
                    onChange={(e) => onUpdate(task.id, { repeat: e.target.value as RepeatRule })}
                    className="solo-field min-w-[144px]"
                  >
                    {REPEAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Optional small task (unified modern switch) */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={task.optional}
                  onClick={() => onUpdate(task.id, { optional: !task.optional })}
                  className="w-full flex items-center justify-between gap-3 pt-1 text-left"
                >
                  <span className="text-xs text-[var(--solo-text-muted)]">
                    Tâche facultative (peut être passée sans retard)
                  </span>
                  <span className="solo-switch" data-checked={task.optional}>
                    <span className="solo-switch-thumb" />
                  </span>
                </button>
              </div>

              {/* Priority & Context (unified .solo-segmented + .solo-glass-lens) */}
              <div className="grid grid-cols-2 gap-3 pt-3.5 border-t border-[var(--solo-border)]">
                <div className="space-y-1.5 min-w-0">
                  <p className="text-[11px] font-medium text-[var(--solo-text-muted)]">Priorité</p>
                  <div className="solo-segmented grid grid-cols-3 gap-0.5 p-0.5 rounded-[11px]">
                    {(
                      [
                        { val: 1, label: 'Léger' },
                        { val: 2, label: 'Normal' },
                        { val: 3, label: 'Fort' },
                      ] as { val: TaskImportance; label: string }[]
                    ).map((lvl) => (
                      <button
                        key={lvl.val}
                        type="button"
                        onClick={() => onUpdate(task.id, { importance: lvl.val })}
                        className={`relative h-7 text-[11px] font-medium rounded-[8px] transition-colors truncate ${
                          task.importance === lvl.val
                            ? 'text-[var(--solo-text)]'
                            : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                        }`}
                      >
                        {task.importance === lvl.val && (
                          <motion.span
                            layoutId="inspector-priority"
                            transition={snappySpring}
                            className="absolute inset-0 rounded-[8px] solo-glass-lens"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{lvl.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <p className="text-[11px] font-medium text-[var(--solo-text-muted)]">Contexte</p>
                  <div className="solo-segmented grid grid-cols-2 gap-0.5 p-0.5 rounded-[11px]">
                    {(
                      [
                        { val: 'personal', label: 'Perso' },
                        { val: 'pro', label: 'Pro' },
                      ] as { val: TaskLifeMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.val}
                        type="button"
                        onClick={() => onUpdate(task.id, { lifeMode: m.val })}
                        className={`relative h-7 text-[11px] font-medium rounded-[8px] transition-colors truncate ${
                          task.lifeMode === m.val
                            ? 'text-[var(--solo-text)]'
                            : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                        }`}
                      >
                        {task.lifeMode === m.val && (
                          <motion.span
                            layoutId="inspector-lifemode"
                            transition={snappySpring}
                            className="absolute inset-0 rounded-[8px] solo-glass-lens"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Subtasks / Steps */}
              <div className="space-y-2 pt-3.5 border-t border-[var(--solo-border)]">
                <p className="text-[11px] font-medium text-[var(--solo-text-muted)]">
                  Étapes ({task.steps.filter((s) => s.done).length}/{task.steps.length})
                </p>

                <div className="space-y-1">
                  {task.steps.map((step) => (
                    <div key={step.id} className="group flex items-center gap-2 py-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate(task.id, {
                            steps: task.steps.map((s) =>
                              s.id === step.id ? { ...s, done: !s.done } : s
                            ),
                          })
                        }
                        aria-label={step.done ? 'Décocher étape' : 'Cocher étape'}
                        className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                          step.done
                            ? 'border-[var(--solo-accent)] bg-[var(--solo-accent)] text-[var(--solo-accent-ink)]'
                            : 'border-[var(--solo-border-strong)] hover:border-[var(--solo-accent)]'
                        }`}
                      >
                        {step.done && <Check className="w-3 h-3 stroke-[2.8]" />}
                      </button>
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) =>
                          onUpdate(task.id, {
                            steps: task.steps.map((s) =>
                              s.id === step.id ? { ...s, title: e.target.value } : s
                            ),
                          })
                        }
                        className={`flex-1 min-w-0 bg-transparent text-xs focus:outline-none ${
                          step.done
                            ? 'line-through text-[var(--solo-text-faint)]'
                            : 'text-[var(--solo-text)]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate(task.id, {
                            steps: task.steps.filter((s) => s.id !== step.id),
                          })
                        }
                        aria-label="Retirer cette étape"
                        className="w-6 h-6 rounded-[8px] flex items-center justify-center text-[var(--solo-text-faint)] hover:text-[var(--solo-danger)] hover:bg-[var(--solo-danger-soft)]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddStep} className="flex items-center gap-2">
                  <Plus className="w-3.5 h-3.5 text-[var(--solo-text-faint)] shrink-0" />
                  <input
                    type="text"
                    value={newStep}
                    onChange={(e) => setNewStep(e.target.value)}
                    placeholder="Ajouter une étape + Entrée…"
                    className="flex-1 bg-transparent text-xs text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none py-1"
                  />
                </form>
              </div>

              {/* Location & Tags */}
              <div className="space-y-2.5 pt-3.5 border-t border-[var(--solo-border)]">
                <div className="flex items-center gap-2">
                  <label className="flex-1 flex items-center gap-2 text-xs text-[var(--solo-text)] min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[var(--solo-text-faint)] shrink-0" />
                    <input
                      type="text"
                      value={task.location}
                      onChange={(e) => onUpdate(task.id, { location: e.target.value })}
                      placeholder="Lieu ou lien visio (facultatif)"
                      className="flex-1 min-w-0 bg-transparent text-xs text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none"
                    />
                  </label>
                  {task.location.trim() && !/^visio$/i.test(task.location.trim()) && (
                    <a
                      href={getGoogleMapsDirectionsUrl(task.location)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 h-7 rounded-[10px] text-[11px] font-medium solo-btn-secondary text-[var(--solo-accent)] whitespace-nowrap shrink-0"
                    >
                      <span>Itinéraire</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="space-y-1.5">
                  {task.tags.length > 0 && (
                    <div className="flex items-center flex-wrap gap-1.5 text-[11px]">
                      {task.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            onUpdate(task.id, { tags: task.tags.filter((t) => t !== tag) })
                          }
                          title="Cliquer pour retirer"
                          className="px-2 h-6 rounded-[8px] solo-btn-secondary text-[var(--solo-text-muted)] hover:text-[var(--solo-danger)]"
                        >
                          #{tag} ×
                        </button>
                      ))}
                    </div>
                  )}
                  <form onSubmit={handleAddTag}>
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      placeholder="Ajouter un mot-clé (ex. santé) + Entrée"
                      className="w-full solo-field placeholder:text-[var(--solo-text-faint)]"
                    />
                  </form>
                </div>
              </div>
            </div>

            {/* Footer note */}
            <div className="hidden md:flex px-4 py-2.5 border-t border-[var(--solo-border)] text-[11px] text-[var(--solo-text-faint)] items-center justify-between">
              <span>Enregistrement automatique</span>
              <span>Échap pour fermer</span>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
