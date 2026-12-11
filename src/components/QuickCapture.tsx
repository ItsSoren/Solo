import { CornerDownLeft, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FormEvent, RefObject, useMemo, useState } from 'react';
import { TaskLifeMode } from '../types/solo';
import { formatDayLabel } from '../utils/dateUtils';
import { snappySpring } from '../utils/motion';
import { ParsedQuickInput, parseQuickCapture } from '../utils/quickParse';

interface QuickCaptureProps {
  inputRef?: RefObject<HTMLInputElement | null>;
  defaultDate?: string;
  defaultLifeMode?: TaskLifeMode;
  placeholder?: string;
  onCreate: (parsed: ParsedQuickInput) => void;
}

export function QuickCapture({
  inputRef,
  defaultDate,
  defaultLifeMode,
  placeholder = 'Ajouter une tâche ou un rendez-vous… (ex. « Dentiste demain 14h ! »)',
  onCreate,
}: QuickCaptureProps) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);

  const preview = useMemo(() => {
    if (!value.trim()) return null;
    return parseQuickCapture(value, { defaultDate, defaultLifeMode });
  }, [value, defaultDate, defaultLifeMode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    const parsed = parseQuickCapture(value, { defaultDate, defaultLifeMode });
    if (!parsed.title) return;
    onCreate(parsed);
    setValue('');
  };

  const detectedParts: string[] = [];
  if (preview) {
    if (preview.planDate) detectedParts.push(formatDayLabel(preview.planDate));
    if (preview.planTime) detectedParts.push(preview.planTime);
    if (preview.importance === 3) detectedParts.push('Prioritaire');
    if (preview.importance === 1) detectedParts.push('Léger');
    if (preview.lifeMode === 'pro') detectedParts.push('Pro');
    if (preview.tags.length > 0) detectedParts.push(preview.tags.map((t) => `#${t}`).join(' '));
  }

  return (
    <form onSubmit={handleSubmit} className="w-full min-w-0 max-w-full">
      <div
        className={`solo-glass flex items-center gap-2 px-2.5 h-9 rounded-xl min-w-0 transition-colors duration-150 ${
          focused
            ? 'border-[var(--solo-accent)] ring-2 ring-[var(--solo-accent-soft)]'
            : 'hover:border-[var(--solo-border-strong)]'
        }`}
      >
        <Plus className="w-3.5 h-3.5 text-[var(--solo-accent)] shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          aria-label="Capture rapide"
          className="flex-1 min-w-0 bg-transparent text-[13px] text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none"
        />

        <AnimatePresence mode="wait" initial={false}>
          {value.trim() ? (
            <motion.button
              key="submit"
              type="submit"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              whileTap={{ scale: 0.94 }}
              transition={snappySpring}
              aria-label="Ajouter"
              className="flex items-center justify-center gap-1 px-2 h-6 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 solo-glass-btn"
            >
              <span className="hidden sm:inline">Ajouter</span>
              <CornerDownLeft className="w-3 h-3" />
            </motion.button>
          ) : (
            <span
              key="hint"
              className="hidden sm:inline font-mono-num text-[10px] text-[var(--solo-text-faint)] whitespace-nowrap shrink-0"
            >
              N
            </span>
          )}
        </AnimatePresence>
      </div>

      {/* Live parsed feedback as clean unboxed metadata */}
      <AnimatePresence>
        {preview && detectedParts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="mt-1.5 px-2 flex items-center gap-2 text-xs text-[var(--solo-text-muted)]"
          >
            <span className="text-[var(--solo-accent)] font-medium">Détecté :</span>
            <span className="truncate">{detectedParts.join(' · ')}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
