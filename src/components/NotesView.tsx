import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckSquare,
  Download,
  Heading2,
  List,
  ListChecks,
  PenLine,
  Pin,
  Plus,
  Search,
  Trash2,
  Type,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import { LifeMode, NoteFont, SoloNote } from '../types/solo';
import { formatRelativeTime } from '../utils/dateUtils';

interface NotesViewProps {
  notes: SoloNote[];
  lifeMode: LifeMode;
  initialSelectedNoteId?: string | null;
  onAddNote: (initial?: { title?: string; content?: string; tags?: string[]; font?: NoteFont }) => SoloNote;
  onUpdateNote: (noteId: string, patch: Partial<SoloNote>) => void;
  onDeleteNote: (noteId: string) => void;
  onPromoteToToday: (title: string) => void;
}

const TEMPLATES: { id: string; label: string; title: string; content: string; tags: string[]; font: NoteFont }[] = [
  {
    id: 'blank',
    label: 'Note libre',
    title: '',
    content: '',
    tags: [],
    font: 'sans',
  },
  {
    id: 'films',
    label: 'Films',
    title: 'Notre liste de films',
    content: '## À regarder\n- [ ] Titre du film — proposé par…\n- [ ] \n\n## On en a pensé quoi ?\n> Film · note /5 · nos avis',
    tags: ['films'],
    font: 'sans',
  },
  {
    id: 'tasting',
    label: 'Dégustations',
    title: 'Nos dégustations',
    content: '## Le classement\n1. Notre favori — /10\n2. À départager — /10\n\n## Nos avis\n- Produit / lieu :\n- Goût · originalité · note /10 :',
    tags: ['classement'],
    font: 'sans',
  },
  {
    id: 'poem',
    label: 'Poème',
    title: 'Un texte à moi',
    content: 'Un premier vers,\nune idée qui reste.',
    tags: ['texte'],
    font: 'serif',
  },
  {
    id: 'checklist',
    label: 'Liste',
    title: 'Nouvelle liste',
    content: '- [ ] Premier élément\n- [ ] Deuxième élément\n- [ ] Troisième élément',
    tags: ['liste'],
    font: 'sans',
  },
];

function getChecklistStats(content: string) {
  const lines = content.split('\n');
  let total = 0;
  let done = 0;
  for (const line of lines) {
    const m = /^\s*-\s+\[([ xX])\]\s+(.+)/.exec(line);
    if (m) {
      total++;
      if (m[1].toLowerCase() === 'x') done++;
    }
  }
  return { total, done };
}

export function NotesView({
  notes,
  lifeMode,
  initialSelectedNoteId,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onPromoteToToday,
}: NotesViewProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialSelectedNoteId ?? notes[0]?.id ?? null
  );
  // Mobile drill-down state: false = list, true = full-screen editor
  const [mobileEditing, setMobileEditing] = useState<boolean>(() => Boolean(initialSelectedNoteId));
  const [editorTab, setEditorTab] = useState<'write' | 'interactive'>('write');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const visibleNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => lifeMode === 'all' || n.lifeMode === lifeMode)
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [notes, lifeMode, query]);

  const activeNote =
    visibleNotes.find((n) => n.id === selectedId) || visibleNotes[0] || null;

  const handleCreateFromTemplate = (tplId: string) => {
    const tpl = TEMPLATES.find((t) => t.id === tplId) || TEMPLATES[0];
    const created = onAddNote({
      title: tpl.title,
      content: tpl.content,
      tags: tpl.tags,
      font: tpl.font,
    });
    setSelectedId(created.id);
    setEditorTab('write');
    setMobileEditing(true);
  };

  const handleExportNote = () => {
    if (!activeNote) return;
    const filename = (activeNote.title || 'note-solo')
      .toLowerCase()
      .replace(/[^a-z0-9àâçéèêëîïôûùüÿñæœ]+/gi, '-')
      .replace(/^-|-$/g, '');
    const md = `# ${activeNote.title || 'Sans titre'}\n\n${activeNote.content}`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename || 'note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const insertSnippet = (prefix: string) => {
    if (!activeNote) return;
    const el = textareaRef.current;
    if (!el) {
      onUpdateNote(activeNote.id, {
        content: `${activeNote.content}${activeNote.content.endsWith('\n') || !activeNote.content ? '' : '\n'}${prefix}`,
      });
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = activeNote.content.slice(0, start);
    const selected = activeNote.content.slice(start, end);
    const after = activeNote.content.slice(end);
    const needsNewline = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
    const nextContent = `${before}${needsNewline}${prefix}${selected}${after}`;
    onUpdateNote(activeNote.id, { content: nextContent });
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = before.length + needsNewline.length + prefix.length + selected.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const toggleChecklistLine = (lineIndex: number) => {
    if (!activeNote) return;
    const lines = activeNote.content.split('\n');
    const line = lines[lineIndex];
    if (!line) return;
    if (/^\s*-\s+\[ \]\s+/.test(line)) {
      lines[lineIndex] = line.replace(/\[ \]/, '[x]');
    } else if (/^\s*-\s+\[[xX]\]\s+/.test(line)) {
      lines[lineIndex] = line.replace(/\[[xX]\]/, '[ ]');
    }
    onUpdateNote(activeNote.id, { content: lines.join('\n') });
  };

  const checklistLines = useMemo(() => {
    if (!activeNote) return [];
    return activeNote.content
      .split('\n')
      .map((line, index) => {
        const m = /^\s*-\s+\[([ xX])\]\s+(.+)/.exec(line);
        if (!m) return null;
        return { index, done: m[1].toLowerCase() === 'x', text: m[2].trim() };
      })
      .filter((x): x is { index: number; done: boolean; text: string } => Boolean(x));
  }, [activeNote]);

  return (
    <div className="h-full w-full max-w-full flex flex-col md:flex-row overflow-hidden pb-[54px] md:pb-0 min-w-0">
      {/* Left Pane: Compact Notes List */}
      <div
        className={`w-full md:w-[216px] lg:w-[256px] shrink-0 h-full md:border-r border-[var(--solo-border)] solo-glass md:border-y-0 md:border-l-0 flex-col overflow-hidden min-w-0 ${
          mobileEditing ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-2 sm:p-2.5 border-b border-[var(--solo-border)] space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-sm sm:text-base font-bold text-[var(--solo-text)]">
              Notes
            </h1>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => handleCreateFromTemplate('blank')}
              aria-label="Nouvelle note"
              title="Nouvelle note"
              className="w-7 h-7 rounded-[10px] inline-flex items-center justify-center shrink-0 solo-glass-btn"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </motion.button>
          </div>

          <div className="relative min-w-0">
            <Search className="w-3.5 h-3.5 text-[var(--solo-text-faint)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer…"
              aria-label="Filtrer les notes"
              className="w-full solo-field !pl-8 placeholder:text-[var(--solo-text-faint)]"
            />
          </div>

          {/* 4-column grid templates (zero horizontal scrollbar!) */}
          <div className="grid grid-cols-4 gap-1 text-[10px]">
            {TEMPLATES.slice(1).map((tpl) => (
              <motion.button
                key={tpl.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => handleCreateFromTemplate(tpl.id)}
                title={`Nouveau modèle : ${tpl.label}`}
                className="min-w-0 px-1 h-6 rounded-[8px] solo-btn-secondary text-[var(--solo-text-muted)] hover:text-[var(--solo-accent)] truncate text-center"
              >
                {tpl.label}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Scrollable Compact Note List */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden solo-scroll divide-y divide-[var(--solo-border)]">
          {visibleNotes.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--solo-text-muted)]">
              Aucune note trouvée.
            </div>
          ) : (
            visibleNotes.map((note) => {
              const isSelected = activeNote?.id === note.id;
              const stats = getChecklistStats(note.content);
              const previewText = note.content
                .replace(/^#+\s*/gm, '')
                .replace(/^\s*-\s+\[[ xX]\]\s*/gm, '')
                .replace(/\n+/g, ' ')
                .trim();

              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(note.id);
                    setMobileEditing(true);
                  }}
                  className={`w-full text-left px-2.5 py-2 transition-colors min-w-0 ${
                    isSelected
                      ? 'bg-[var(--solo-accent-soft)]'
                      : 'hover:bg-[var(--solo-surface-subtle)]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span className="font-display text-[13px] font-semibold text-[var(--solo-text)] truncate">
                      {note.title || 'Note sans titre'}
                    </span>
                    {note.pinned && (
                      <Pin className="w-3 h-3 text-[var(--solo-accent)] shrink-0" />
                    )}
                  </div>
                  {previewText && (
                    <p className="mt-0.5 text-[11px] text-[var(--solo-text-muted)] line-clamp-1">
                      {previewText}
                    </p>
                  )}
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--solo-text-faint)] tabular-nums">
                    <span>{formatRelativeTime(note.updatedAt)}</span>
                    {stats.total > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {stats.done}/{stats.total}
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Distraction-free Auto-Saving Editor */}
      <div
        className={`flex-1 flex-col min-w-0 overflow-y-auto overflow-x-hidden solo-scroll ${
          mobileEditing ? 'flex' : 'hidden md:flex'
        }`}
      >
        {activeNote ? (
          <div
            key={activeNote.id}
            className="flex-1 flex flex-col max-w-3xl w-full mx-auto px-2.5 sm:px-5 py-2 sm:py-3.5 min-w-0 solo-view-enter"
          >
            {/* Compact Mobile Back Bar */}
            <div className="md:hidden flex items-center justify-between mb-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setMobileEditing(false)}
                className="inline-flex items-center gap-1 px-2 h-7 -ml-1.5 rounded-lg text-xs font-semibold text-[var(--solo-accent)] hover:bg-[var(--solo-accent-soft)]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Notes</span>
              </motion.button>
              <span className="text-[10.5px] text-[var(--solo-text-faint)]">Sauvegardé</span>
            </div>

            {/* Ultra-Compact Wrapping Editor Toolbar (never overflows 320px!) */}
            <div className="solo-glass rounded-xl px-1.5 py-1 flex flex-wrap items-center justify-between gap-1 min-w-0">
              <div className="flex items-center gap-0.5 min-w-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => insertSnippet('## ')}
                  title="Ajouter un titre"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface)] hover:text-[var(--solo-text)]"
                >
                  <Heading2 className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => insertSnippet('- ')}
                  title="Ajouter une puce"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface)] hover:text-[var(--solo-text)]"
                >
                  <List className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => insertSnippet('- [ ] ')}
                  title="Ajouter une case à cocher"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface)] hover:text-[var(--solo-text)]"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                </motion.button>

                {checklistLines.length > 0 && (
                  <div className="ml-0.5 flex items-center p-0.5 rounded-[10px] solo-segmented shrink-0">
                    {(
                      [
                        { id: 'write', label: 'Écrire', icon: PenLine },
                        { id: 'interactive', label: `Cases (${checklistLines.length})`, icon: ListChecks },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-label={opt.label}
                          title={opt.label}
                          onClick={() => setEditorTab(opt.id)}
                          className={`w-7 lg:w-auto lg:px-2 h-6 inline-flex items-center justify-center gap-1 text-[11px] font-medium rounded-[7px] transition-colors whitespace-nowrap ${
                            editorTab === opt.id
                              ? 'solo-glass-lens text-[var(--solo-text)]'
                              : 'text-[var(--solo-text-muted)]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="hidden lg:inline">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() =>
                    onUpdateNote(activeNote.id, {
                      font: activeNote.font === 'serif' ? 'sans' : 'serif',
                    })
                  }
                  aria-label={activeNote.font === 'serif' ? 'Passer en police Sans' : 'Passer en police Serif'}
                  title={activeNote.font === 'serif' ? 'Passer en police Sans' : 'Passer en police Serif (poème / livre)'}
                  className={`w-7 h-7 rounded-[9px] inline-flex items-center justify-center transition-colors ${
                    activeNote.font === 'serif'
                      ? 'solo-btn-secondary-active'
                      : 'text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface-hover)]'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={handleExportNote}
                  title="Exporter en Markdown (.md)"
                  aria-label="Exporter la note"
                  className="w-7 h-7 rounded-[9px] flex items-center justify-center text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface-hover)] hover:text-[var(--solo-text)]"
                >
                  <Download className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => onUpdateNote(activeNote.id, { pinned: !activeNote.pinned })}
                  title={activeNote.pinned ? 'Désépingler' : 'Épingler'}
                  className={`w-7 h-7 rounded-[9px] flex items-center justify-center transition-colors ${
                    activeNote.pinned
                      ? 'solo-btn-secondary-active'
                      : 'text-[var(--solo-text-muted)] hover:bg-[var(--solo-surface-hover)]'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    onDeleteNote(activeNote.id);
                    setMobileEditing(false);
                  }}
                  title="Supprimer cette note"
                  aria-label="Supprimer cette note"
                  className="w-7 h-7 rounded-[9px] flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-danger)] hover:bg-[var(--solo-danger-soft)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </div>

            {/* Title Input */}
            <input
              type="text"
              value={activeNote.title}
              onChange={(e) => onUpdateNote(activeNote.id, { title: e.target.value })}
              placeholder="Titre de la note…"
              className={`mt-2.5 w-full bg-transparent text-lg sm:text-xl font-bold tracking-tight text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none ${
                activeNote.font === 'serif' ? 'font-note-serif' : 'font-display'
              }`}
            />

            {/* Body or Interactive Checklist Mode */}
            {editorTab === 'write' ? (
              <textarea
                ref={textareaRef}
                value={activeNote.content}
                onChange={(e) => onUpdateNote(activeNote.id, { content: e.target.value })}
                placeholder="Écris librement… Utilise « - [ ] » pour créer des cases à cocher."
                className={`mt-1.5 flex-1 min-h-[200px] w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-[var(--solo-text)] placeholder:text-[var(--solo-text-faint)] focus:outline-none ${
                  activeNote.font === 'serif' ? 'font-note-serif text-[14.5px]' : ''
                }`}
              />
            ) : (
              <div className="mt-5 space-y-2">
                <p className="text-xs text-[var(--solo-text-muted)] mb-3">
                  Coche tes éléments ou envoie-les dans Aujourd’hui en un geste.
                </p>
                {checklistLines.map((item) => (
                  <div
                    key={item.index}
                    className="solo-glass flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl"
                  >
                    <button
                      type="button"
                      onClick={() => toggleChecklistLine(item.index)}
                      className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                    >
                      <span
                        className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                          item.done
                            ? 'border-[var(--solo-accent)] bg-[var(--solo-accent)] text-[var(--solo-accent-ink)]'
                            : 'border-[var(--solo-border-strong)]'
                        }`}
                      >
                        {item.done && <Check className="w-3 h-3 stroke-[2.8]" />}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          item.done
                            ? 'line-through text-[var(--solo-text-faint)]'
                            : 'text-[var(--solo-text)]'
                        }`}
                      >
                        {item.text}
                      </span>
                    </button>
                    {!item.done && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => onPromoteToToday(item.text)}
                        aria-label="Envoyer dans Aujourd’hui"
                        title="Envoyer dans Aujourd’hui"
                        className="inline-flex items-center justify-center gap-1 w-7 h-7 sm:w-auto sm:px-2.5 rounded-[10px] solo-btn-secondary text-xs font-medium text-[var(--solo-accent)] whitespace-nowrap shrink-0"
                      >
                        <span className="hidden sm:inline">Aujourd’hui</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </motion.button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Quick Checklist Action Bar when writing */}
            {editorTab === 'write' && checklistLines.length > 0 && (
              <div className="mt-5 pt-3.5 border-t border-[var(--solo-border)]">
                <p className="text-xs font-medium text-[var(--solo-text-muted)] mb-2">
                  Actions détectées ({checklistLines.filter((c) => !c.done).length} ouvertes)
                </p>
                <div className="space-y-1.5">
                  {checklistLines.slice(0, 4).map((item) => (
                    <div
                      key={item.index}
                      className="flex items-center justify-between gap-3 text-sm py-1"
                    >
                      <button
                        type="button"
                        onClick={() => toggleChecklistLine(item.index)}
                        className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                      >
                        <span
                          className={`w-[17px] h-[17px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                            item.done
                              ? 'border-[var(--solo-accent)] bg-[var(--solo-accent)] text-[var(--solo-accent-ink)]'
                              : 'border-[var(--solo-border-strong)]'
                          }`}
                        >
                          {item.done && <Check className="w-2.5 h-2.5 stroke-[2.8]" />}
                        </span>
                        <span
                          className={`truncate ${
                            item.done
                              ? 'line-through text-[var(--solo-text-faint)]'
                              : 'text-[var(--solo-text)]'
                          }`}
                        >
                          {item.text}
                        </span>
                      </button>
                      {!item.done && (
                        <button
                          type="button"
                          onClick={() => onPromoteToToday(item.text)}
                          className="px-2 h-6 rounded-[8px] solo-btn-secondary text-[11px] font-medium text-[var(--solo-accent)] whitespace-nowrap shrink-0"
                        >
                          Aujourd’hui
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="font-display text-lg font-semibold text-[var(--solo-text)]">
              Aucune note sélectionnée
            </p>
            <p className="mt-1 text-sm text-[var(--solo-text-muted)]">
              Crée une note pour poser tes idées, tes listes ou tes comptes-rendus.
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => handleCreateFromTemplate('blank')}
              className="mt-4 px-4 h-9 rounded-[10px] text-xs font-semibold solo-glass-btn"
            >
              Créer une note
            </motion.button>
          </div>
        )}
      </div>
    </div>
  );
}
