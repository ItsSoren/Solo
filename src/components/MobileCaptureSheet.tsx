import { CornerDownLeft, FileText, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { TaskImportance, TaskLifeMode } from '../types/solo';
import { addDays, formatDayLabel, toDayKey } from '../utils/dateUtils';
import { sheetSpring, snappySpring } from '../utils/motion';
import { ParsedQuickInput, parseQuickCapture } from '../utils/quickParse';
import { useSheetDrag } from '../utils/useSheetDrag';

interface MobileCaptureSheetProps {
  open: boolean;
  defaultLifeMode: TaskLifeMode;
  onClose: () => void;
  onCreateTask: (parsed: ParsedQuickInput) => void;
  onCreateNote: (title: string) => void;
}

export function MobileCaptureSheet({
  open,
  defaultLifeMode,
  onClose,
  onCreateTask,
  onCreateNote,
}: MobileCaptureSheetProps) {
  const todayKey = toDayKey();
  const tomorrowKey = addDays(todayKey, 1);

  const [mode, setMode] = useState<'task' | 'note'>('task');
  const [text, setText] = useState('');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [priority, setPriority] = useState<TaskImportance>(2);

  const { dragY, backdropOpacity, isDragging, handleProps } = useSheetDrag({
    open,
    onClose,
  });

  useEffect(() => {
    if (open) {
      setText('');
      setSelectedDate(todayKey);
      setPriority(2);
      setMode('task');
    }
  }, [open, todayKey]);

  const preview = useMemo(() => {
    if (!text.trim() || mode !== 'task') return null;
    const parsed = parseQuickCapture(text, {
      defaultDate: selectedDate,
      defaultLifeMode,
    });
    return {
      ...parsed,
      importance: parsed.importance !== 2 ? parsed.importance : priority,
    };
  }, [text, mode, selectedDate, defaultLifeMode, priority]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (mode === 'note') {
      onCreateNote(text.trim());
      onClose();
      return;
    }
    const parsed = parseQuickCapture(text, {
      defaultDate: selectedDate,
      defaultLifeMode,
    });
    onCreateTask({
      ...parsed,
      importance: parsed.importance !== 2 ? parsed.importance : priority,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            style={{ opacity: backdropOpacity }}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.9 }}
            transition={sheetSpring}
            style={{ y: dragY }}
            role="dialog"
            aria-label="Capture rapide"
            className="relative z-10 w-full max-w-lg solo-glass-elevated rounded-t-3xl md:rounded-2xl px-4 pt-0 pb-5 pb-safe space-y-3.5"
          >
            {/* Draggable Grab Handle + Mode Header */}
            <div
              {...handleProps}
              className="touch-none select-none cursor-grab active:cursor-grabbing pt-2.5 space-y-2.5"
            >
              <div
                aria-label="Glisser vers le bas pour fermer"
                title="Glisser vers le bas pour fermer"
                className="flex justify-center"
              >
                <span
                  className={`h-1 rounded-full transition-all duration-150 ${
                    isDragging
                      ? 'w-14 bg-[var(--solo-accent)]'
                      : 'w-10 bg-[var(--solo-border-strong)]'
                  }`}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="solo-segmented inline-flex items-center p-0.5 rounded-[11px]">
                  {(
                    [
                      { id: 'task', label: 'Tâche / RDV' },
                      { id: 'note', label: 'Note rapide' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMode(item.id)}
                      className={`relative px-3 h-7 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap ${
                        mode === item.id
                          ? 'text-[var(--solo-text)]'
                          : 'text-[var(--solo-text-muted)]'
                      }`}
                    >
                      {mode === item.id && (
                        <motion.span
                          layoutId="capture-sheet-mode"
                          transition={snappySpring}
                          className="absolute inset-0 rounded-[8px] solo-glass-lens"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  ))}
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={onClose}
                  aria-label="Fermer"
                  className="w-7 h-7 rounded-[10px] flex items-center justify-center solo-btn-secondary text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
                >
                  <X className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </div>

            {/* Input */}
            <input
              autoFocus
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                mode === 'task'
                  ? 'Ex. Dentiste demain 14h ! ou Acheter du pain'
                  : 'Titre ou idée de note…'
              }
              className="w-full solo-field !h-11 !px-3.5 !text-sm placeholder:text-[var(--solo-text-faint)]"
            />

            {/* Compact 4-column quick options (unified secondary glass buttons) */}
            {mode === 'task' && (
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'Aujourd’hui', value: todayKey },
                  { label: 'Demain', value: tomorrowKey },
                  { label: 'À trier', value: '' },
                ].map((opt) => {
                  const active = selectedDate === opt.value;
                  return (
                    <motion.button
                      key={opt.label}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setSelectedDate(opt.value)}
                      className={`min-w-0 px-1.5 h-8 rounded-[10px] text-[11px] font-medium truncate ${
                        active
                          ? 'solo-btn-secondary-active'
                          : 'solo-btn-secondary text-[var(--solo-text-muted)]'
                      }`}
                    >
                      {opt.label}
                    </motion.button>
                  );
                })}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setPriority((p) => (p === 3 ? 2 : 3))}
                  className={`min-w-0 px-1.5 h-8 rounded-[10px] text-[11px] font-medium truncate transition-colors ${
                    priority === 3
                      ? 'border border-[var(--solo-danger)] bg-[var(--solo-danger-soft)] text-[var(--solo-danger)]'
                      : 'solo-btn-secondary text-[var(--solo-text-muted)]'
                  }`}
                >
                  Prioritaire
                </motion.button>
              </div>
            )}

            {/* Quiet parsed feedback */}
            {preview && (
              <p className="text-xs text-[var(--solo-text-muted)] px-1 tabular-nums">
                <span className="text-[var(--solo-accent)] font-medium">Résumé : </span>
                {[
                  formatDayLabel(preview.planDate),
                  preview.planTime || null,
                  preview.importance === 3 ? 'Prioritaire' : null,
                  preview.tags.length > 0 ? preview.tags.map((t) => `#${t}`).join(' ') : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}

            {/* Full-width Thumb CTA */}
            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              disabled={!text.trim()}
              className="w-full h-11 rounded-[12px] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-45 solo-glass-btn"
            >
              {mode === 'note' ? (
                <>
                  <FileText className="w-4 h-4" />
                  <span>Ouvrir la note</span>
                </>
              ) : (
                <>
                  <span>Ajouter</span>
                  <CornerDownLeft className="w-4 h-4" />
                </>
              )}
            </motion.button>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
