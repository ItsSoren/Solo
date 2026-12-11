import {
  CalendarDays,
  CheckSquare,
  FileText,
  Plus,
  Search,
  Settings,
  SunMedium,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { NavSection, SoloNote, SoloTask } from '../types/solo';
import { formatDayLabel } from '../utils/dateUtils';
import { sheetSpring } from '../utils/motion';
import { ParsedQuickInput, parseQuickCapture } from '../utils/quickParse';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tasks: SoloTask[];
  notes: SoloNote[];
  onNavigate: (section: NavSection) => void;
  onInspectTask: (taskId: string) => void;
  onOpenNote: (noteId: string) => void;
  onQuickCreateTask: (parsed: ParsedQuickInput) => void;
  onCreateNote: () => void;
}

export function CommandPalette({
  open,
  onClose,
  tasks,
  notes,
  onNavigate,
  onInspectTask,
  onOpenNote,
  onQuickCreateTask,
  onCreateNote,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const matchingTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tasks.filter((t) => t.state !== 'completed').slice(0, 4);
    return tasks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [tasks, query]);

  const matchingNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes.slice(0, 3);
    return notes
      .filter(
        (n) =>
          n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [notes, query]);

  const handleInstantCreate = () => {
    if (!query.trim()) return;
    const parsed = parseQuickCapture(query);
    onQuickCreateTask(parsed);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={sheetSpring}
            role="dialog"
            aria-label="Recherche et actions rapides"
            className="relative z-10 w-full max-w-xl solo-glass-elevated rounded-2xl overflow-hidden"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 h-13 border-b border-[var(--solo-border)]">
              <Search className="w-4 h-4 text-[var(--solo-text-faint)] shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') onClose();
                  if (
                    e.key === 'Enter' &&
                    query.trim() &&
                    matchingTasks.length === 0 &&
                    matchingNotes.length === 0
                  ) {
                    e.preventDefault();
                    handleInstantCreate();
                  }
                }}
                placeholder="Chercher une tâche, une note, ou taper pour créer…"
                className="flex-1 bg-transparent text-sm text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none"
              />
              <kbd className="hidden sm:inline font-mono-num text-[11px] text-[var(--solo-text-faint)]">
                Échap
              </kbd>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
              {query.trim() && (
                <button
                  type="button"
                  onClick={handleInstantCreate}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-sm bg-[var(--solo-accent-soft)] text-[var(--solo-accent)] font-medium"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span className="truncate">Créer la tâche « {query.trim()} »</span>
                </button>
              )}

              {!query.trim() && (
                <div>
                  <p className="px-3 py-1 text-[11px] font-medium text-[var(--solo-text-faint)]">
                    Accès rapide
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'today', label: 'Aujourd’hui', icon: SunMedium },
                        { id: 'calendar', label: 'Agenda', icon: CalendarDays },
                        { id: 'notes', label: 'Notes', icon: FileText },
                        { id: 'shared', label: 'Partagé', icon: Users },
                        { id: 'settings', label: 'Réglages', icon: Settings },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onNavigate(item.id);
                            onClose();
                          }}
                          className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--solo-text)] hover:bg-[var(--solo-surface-subtle)] transition-colors"
                        >
                          <Icon className="w-3.5 h-3.5 text-[var(--solo-accent)]" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        onCreateNote();
                        onNavigate('notes');
                        onClose();
                      }}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--solo-text)] hover:bg-[var(--solo-surface-subtle)] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[var(--solo-accent)]" />
                      <span>Nouvelle note</span>
                    </button>
                  </div>
                </div>
              )}

              {matchingTasks.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[11px] font-medium text-[var(--solo-text-faint)]">
                    Tâches
                  </p>
                  <div className="space-y-0.5">
                    {matchingTasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => {
                          onInspectTask(task.id);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-[var(--solo-surface-subtle)] transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0 text-sm text-[var(--solo-text)]">
                          <CheckSquare className="w-3.5 h-3.5 text-[var(--solo-text-faint)] shrink-0" />
                          <span className="truncate">{task.title}</span>
                        </span>
                        <span className="text-xs text-[var(--solo-text-faint)] whitespace-nowrap shrink-0 tabular-nums">
                          {formatDayLabel(task.planDate)}
                          {task.planTime ? ` · ${task.planTime}` : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchingNotes.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[11px] font-medium text-[var(--solo-text-faint)]">
                    Notes
                  </p>
                  <div className="space-y-0.5">
                    {matchingNotes.map((note) => (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => {
                          onOpenNote(note.id);
                          onClose();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left hover:bg-[var(--solo-surface-subtle)] transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-[var(--solo-text-faint)] shrink-0" />
                        <span className="text-sm text-[var(--solo-text)] truncate">
                          {note.title || 'Note sans titre'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
