import {
  Check,
  CheckSquare,
  ChevronDown,
  Copy,
  FileText,
  History,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FormEvent, useEffect, useState } from 'react';
import { SharedRole, SharedSpace } from '../types/solo';
import { formatRelativeTime } from '../utils/dateUtils';

interface SharedViewProps {
  spaces: SharedSpace[];
  activeSpaceId?: string | null;
  onSelectSpace?: (spaceId: string) => void;
  isSignedIn?: boolean;
  currentUserId?: string;
  pendingInviteCode?: string;
  onJoinSpace?: (code: string) => Promise<string>;
  onCreateSpace: (name: string, description: string) => SharedSpace;
  onAddTask: (spaceId: string, title: string) => void;
  onToggleTask: (spaceId: string, taskId: string) => void;
  onDeleteTask: (spaceId: string, taskId: string) => void;
  onAddNote: (spaceId: string, title: string) => void;
  onUpdateNote: (spaceId: string, noteId: string, content: string, title?: string) => void;
  onUpdateRole: (spaceId: string, memberId: string, role: SharedRole) => void;
  onAddMember: (spaceId: string, name: string, email: string, role: SharedRole) => void;
  onRegenerateCode: (spaceId: string) => void;
  onNotify: (msg: string) => void;
}

const ROLE_LABELS: Record<SharedRole, string> = {
  admin: 'Admin',
  member: 'Membre',
  viewer: 'Spectateur',
};

export function SharedView({
  spaces,
  activeSpaceId,
  onSelectSpace,
  isSignedIn = false,
  currentUserId = '',
  pendingInviteCode = '',
  onJoinSpace,
  onCreateSpace,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onAddNote,
  onUpdateNote,
  onUpdateRole,
  onAddMember,
  onRegenerateCode,
  onNotify,
}: SharedViewProps) {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(
    activeSpaceId ?? spaces[0]?.id ?? null
  );
  const [mobilePickerOpen, setMobilePickerOpen] = useState(false);
  const [tab, setTab] = useState<'tasks' | 'notes' | 'members' | 'history'>('tasks');
  const [creatingSpace, setCreatingSpace] = useState(false);
  const [joiningSpace, setJoiningSpace] = useState(Boolean(pendingInviteCode));
  const [joinCode, setJoinCode] = useState(pendingInviteCode);
  const [joinBusy, setJoinBusy] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState('');
  const [newSpaceDesc, setNewSpaceDesc] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<SharedRole>('member');

  useEffect(() => {
    if (activeSpaceId !== undefined && activeSpaceId !== selectedSpaceId) {
      setSelectedSpaceId(activeSpaceId);
    }
  }, [activeSpaceId, selectedSpaceId]);

  const selectSpace = (id: string) => {
    setSelectedSpaceId(id);
    onSelectSpace?.(id);
  };

  const activeSpace = spaces.find((s) => s.id === selectedSpaceId) || spaces[0] || null;
  const currentMemberRole: SharedRole =
    isSignedIn && currentUserId && activeSpace
      ? activeSpace.members.find((m) => m.id === currentUserId)?.role || 'member'
      : 'admin';
  const canEditSpace = !isSignedIn || currentMemberRole === 'admin' || currentMemberRole === 'member';
  const isAdminSpace = !isSignedIn || currentMemberRole === 'admin';
  const activeOpenCount = activeSpace
    ? activeSpace.tasks.filter((t) => t.state !== 'completed').length
    : 0;

  const handleJoinSpace = async (e: FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim() || !onJoinSpace) return;
    setJoinBusy(true);
    try {
      const joinedId = await onJoinSpace(joinCode);
      selectSpace(joinedId);
      setJoinCode('');
      setJoiningSpace(false);
    } catch (err: unknown) {
      onNotify((err as Error)?.message || 'Impossible de rejoindre cet espace');
    } finally {
      setJoinBusy(false);
    }
  };

  const handleCreateSpace = (e: FormEvent) => {
    e.preventDefault();
    if (!newSpaceName.trim()) return;
    const created = onCreateSpace(newSpaceName, newSpaceDesc);
    selectSpace(created.id);
    setNewSpaceName('');
    setNewSpaceDesc('');
    setCreatingSpace(false);
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (!activeSpace || !newTaskTitle.trim()) return;
    onAddTask(activeSpace.id, newTaskTitle);
    setNewTaskTitle('');
  };

  const handleCopyCode = () => {
    if (!activeSpace) return;
    navigator.clipboard?.writeText(activeSpace.inviteCode).catch(() => {});
    onNotify('Code d’invitation copié');
  };

  const handleAddMember = (e: FormEvent) => {
    e.preventDefault();
    if (!activeSpace || !memberName.trim()) return;
    onAddMember(activeSpace.id, memberName, memberEmail || 'invite@solo.app', memberRole);
    setMemberName('');
    setMemberEmail('');
  };

  return (
    <div className="h-full w-full max-w-full overflow-y-auto overflow-x-hidden solo-scroll">
      <div className="max-w-[1360px] mx-auto px-2 sm:px-3.5 md:px-4 pt-1.5 sm:pt-2.5 pb-[58px] md:pb-3 space-y-2 min-w-0">
      <div className="flex items-center justify-between gap-2 px-0.5 min-w-0">
        <div className="min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-[var(--solo-text)] truncate">
            Espaces partagés
          </h1>
          <p className="hidden sm:block text-[11px] text-[var(--solo-text-muted)] truncate">
            Tâches communes, listes partagées et rôles.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSignedIn && onJoinSpace && (
            <button
              type="button"
              onClick={() => {
                setJoiningSpace((v) => !v);
                setCreatingSpace(false);
              }}
              aria-label="Rejoindre un espace"
              title="Rejoindre avec un code"
              className="inline-flex items-center justify-center gap-1.5 w-7 h-7 sm:w-auto sm:px-2.5 sm:h-7 rounded-[10px] text-[11px] font-medium whitespace-nowrap shrink-0 solo-btn-secondary"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Rejoindre</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCreatingSpace((v) => !v);
              setJoiningSpace(false);
            }}
            aria-label="Nouvel espace"
            title="Nouvel espace"
            className="inline-flex items-center justify-center gap-1.5 w-7 h-7 sm:w-auto sm:px-2.5 sm:h-7 rounded-[10px] text-[11px] font-medium whitespace-nowrap shrink-0 solo-glass-btn"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">Nouvel espace</span>
          </button>
        </div>
      </div>

      {/* Inline Join by Invite Code */}
      {joiningSpace && isSignedIn && onJoinSpace && (
        <form
          onSubmit={handleJoinSpace}
          className="p-3.5 rounded-2xl solo-glass space-y-2.5 min-w-0"
        >
          <p className="font-display text-xs sm:text-sm font-semibold text-[var(--solo-text)]">
            Rejoindre un espace avec un code
          </p>
          <div className="flex items-center gap-2">
            <input
              autoFocus
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Code d’invitation (20 caractères)"
              maxLength={24}
              className="flex-1 min-w-0 solo-field font-mono-num"
            />
            <button
              type="button"
              onClick={() => setJoiningSpace(false)}
              className="px-3 h-8 rounded-[10px] solo-btn-secondary text-xs font-medium text-[var(--solo-text-muted)]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={joinBusy}
              className="px-3 h-8 rounded-[10px] text-xs font-semibold solo-glass-btn disabled:opacity-50"
            >
              {joinBusy ? 'Connexion…' : 'Rejoindre'}
            </button>
          </div>
        </form>
      )}

      {/* Inline Space Creator */}
      {creatingSpace && (
        <form
          onSubmit={handleCreateSpace}
          className="p-3.5 rounded-2xl solo-glass space-y-2.5 min-w-0"
        >
          <p className="font-display text-xs sm:text-sm font-semibold text-[var(--solo-text)]">
            Créer un espace commun
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              autoFocus
              type="text"
              required
              value={newSpaceName}
              onChange={(e) => setNewSpaceName(e.target.value)}
              placeholder="Nom de l’espace (ex. Coloc, Vacances)"
              className="min-w-0 solo-field"
            />
            <input
              type="text"
              value={newSpaceDesc}
              onChange={(e) => setNewSpaceDesc(e.target.value)}
              placeholder="Courte description (facultatif)"
              className="min-w-0 solo-field"
            />
          </div>
          <div className="flex items-center gap-1.5 justify-end">
            <button
              type="button"
              onClick={() => setCreatingSpace(false)}
              className="px-3 h-7 rounded-[10px] solo-btn-secondary text-xs font-medium text-[var(--solo-text-muted)]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-3 h-7 rounded-[10px] text-xs font-semibold solo-glass-btn"
            >
              Créer
            </button>
          </div>
        </form>
      )}

      {/* Spaces Grid / Workspace (2 columns starting at md:768px!) */}
      {spaces.length === 0 ? (
        <div className="solo-glass rounded-2xl p-8 text-center">
          <Users className="w-7 h-7 text-[var(--solo-text-faint)] mx-auto mb-2" />
          <p className="font-display text-sm font-semibold text-[var(--solo-text)]">
            Aucun espace partagé pour le moment
          </p>
          <p className="mt-1 text-xs text-[var(--solo-text-muted)]">
            Crée un espace pour organiser des courses, un voyage ou un projet à plusieurs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-start min-w-0">
          {/* Mobile Interactive Space Switcher (tapping opens space list + quick create!) */}
          {activeSpace && (
            <div className="md:hidden solo-glass rounded-2xl overflow-hidden min-w-0">
              <button
                type="button"
                onClick={() => setMobilePickerOpen((o) => !o)}
                aria-expanded={mobilePickerOpen}
                className="w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-[var(--solo-surface-subtle)]/50 transition-colors min-w-0"
              >
                <div className="min-w-0">
                  <p className="font-display text-[13.5px] font-bold text-[var(--solo-text)] truncate">
                    {activeSpace.name}
                  </p>
                  {activeSpace.description && (
                    <p className="mt-0.5 text-[11px] text-[var(--solo-text-muted)] truncate">
                      {activeSpace.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10.5px] text-[var(--solo-text-faint)] tabular-nums">
                    {activeSpace.members.length}m
                  </span>
                  {activeOpenCount > 0 && (
                    <span className="solo-notif-badge scale-[0.9]">{activeOpenCount}</span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--solo-text-muted)] transition-transform duration-150 ${
                      mobilePickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {mobilePickerOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden border-t border-[var(--solo-border)]"
                  >
                    <div className="divide-y divide-[var(--solo-border)]">
                      {spaces.map((space) => {
                        const selected = activeSpace.id === space.id;
                        const openCount = space.tasks.filter((t) => t.state !== 'completed').length;
                        return (
                          <button
                            key={space.id}
                            type="button"
                            onClick={() => {
                              selectSpace(space.id);
                              setMobilePickerOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                              selected
                                ? 'bg-[var(--solo-accent-soft)]'
                                : 'hover:bg-[var(--solo-surface-subtle)]/60'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Check
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  selected ? 'text-[var(--solo-accent)] opacity-100' : 'opacity-0'
                                }`}
                              />
                              <span className="text-xs font-semibold text-[var(--solo-text)] truncate">
                                {space.name}
                              </span>
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] text-[var(--solo-text-faint)] tabular-nums">
                                {space.members.length}m
                              </span>
                              {openCount > 0 && (
                                <span className="solo-notif-badge scale-[0.85]">{openCount}</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setMobilePickerOpen(false);
                          setCreatingSpace(true);
                        }}
                        className="w-full text-left px-3 py-2 flex items-center gap-2 text-xs font-semibold text-[var(--solo-accent)] hover:bg-[var(--solo-accent-soft)]/60 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>Créer un nouvel espace</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Desktop (md+) Spaces Selector List */}
          <div className="hidden md:block md:col-span-4 min-w-0 solo-glass rounded-2xl overflow-hidden divide-y divide-[var(--solo-border)]">
            {spaces.map((space) => {
              const selected = activeSpace?.id === space.id;
              const openCount = space.tasks.filter((t) => t.state !== 'completed').length;
              return (
                <button
                  key={space.id}
                  type="button"
                  onClick={() => selectSpace(space.id)}
                  className={`w-full text-left px-3 py-2 transition-colors min-w-0 ${
                    selected
                      ? 'bg-[var(--solo-accent-soft)]'
                      : 'hover:bg-[var(--solo-surface-subtle)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <p className="font-display text-[13px] font-semibold text-[var(--solo-text)] truncate">
                      {space.name}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] text-[var(--solo-text-faint)] tabular-nums">
                        {space.members.length}m
                      </span>
                      {openCount > 0 && (
                        <span className="solo-notif-badge scale-[0.9]">{openCount}</span>
                      )}
                    </div>
                  </div>
                  {space.description && (
                    <p className="mt-0.5 text-[11px] text-[var(--solo-text-muted)] line-clamp-1">
                      {space.description}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Space Detail (no duplicate title on mobile!) */}
          {activeSpace && (
            <div className="md:col-span-8 min-w-0 solo-glass rounded-2xl overflow-hidden">
              <div className="px-2.5 sm:px-3 py-2 border-b border-[var(--solo-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-2 min-w-0">
                <div className="hidden md:block min-w-0">
                  <h2 className="font-display text-sm font-bold text-[var(--solo-text)] truncate">
                    {activeSpace.name}
                  </h2>
                  {activeSpace.description && (
                    <p className="text-[11px] text-[var(--solo-text-muted)] truncate">
                      {activeSpace.description}
                    </p>
                  )}
                </div>

                {/* Section Tabs (Icon-only until lg so they never overflow!) */}
                <div className="grid grid-cols-4 lg:flex items-center gap-0.5 p-0.5 rounded-[11px] solo-segmented w-full lg:w-auto shrink-0">
                  {(
                    [
                      { id: 'tasks', label: `Tâches (${activeSpace.tasks.length})`, icon: CheckSquare },
                      { id: 'notes', label: `Notes (${activeSpace.notes.length})`, icon: FileText },
                      { id: 'members', label: 'Membres', icon: Users },
                      { id: 'history', label: 'Historique', icon: History },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={item.label}
                        title={item.label}
                        onClick={() => setTab(item.id)}
                        className={`px-2 h-7 inline-flex items-center justify-center gap-1 text-[11px] font-medium rounded-[8px] transition-colors whitespace-nowrap min-w-0 ${
                          tab === item.id
                            ? 'solo-glass-lens text-[var(--solo-text)]'
                            : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden lg:inline truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tab Content */}
              <div className="p-3">
                {tab === 'tasks' && (
                  <div className="space-y-2.5">
                    {canEditSpace ? (
                      <form onSubmit={handleAddTask} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newTaskTitle}
                          onChange={(e) => setNewTaskTitle(e.target.value)}
                          placeholder="Ajouter une tâche commune…"
                          className="flex-1 min-w-0 solo-field placeholder:text-[var(--solo-text-faint)]"
                        />
                        <button
                          type="submit"
                          aria-label="Ajouter la tâche"
                          title="Ajouter"
                          className="w-8 h-8 sm:w-auto sm:px-3 rounded-[10px] inline-flex items-center justify-center gap-1 text-[11px] font-medium whitespace-nowrap shrink-0 solo-glass-btn"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span className="hidden sm:inline">Ajouter</span>
                        </button>
                      </form>
                    ) : (
                      <p className="text-xs text-[var(--solo-text-muted)]">
                        Rôle spectateur · lecture seule
                      </p>
                    )}

                    {activeSpace.tasks.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--solo-text-muted)]">
                        Aucune tâche dans cet espace.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--solo-border)] border-t border-[var(--solo-border)]">
                        {activeSpace.tasks.map((task) => {
                          const done = task.state === 'completed';
                          return (
                            <div
                              key={task.id}
                              className="group flex items-center justify-between gap-2 py-2"
                            >
                              <button
                                type="button"
                                disabled={!canEditSpace}
                                onClick={() => onToggleTask(activeSpace.id, task.id)}
                                className="flex items-center gap-3 flex-1 min-w-0 text-left disabled:cursor-default"
                              >
                                <span
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                    done
                                      ? 'border-[var(--solo-accent)] bg-[var(--solo-accent)] text-[var(--solo-accent-ink)]'
                                      : 'border-[var(--solo-border-strong)]'
                                  }`}
                                >
                                  {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                                </span>
                                <span
                                  className={`text-sm truncate ${
                                    done
                                      ? 'line-through text-[var(--solo-text-faint)]'
                                      : 'text-[var(--solo-text)] font-medium'
                                  }`}
                                >
                                  {task.title}
                                </span>
                              </button>
                              {canEditSpace && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(activeSpace.id, task.id)}
                                  aria-label="Supprimer"
                                  className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--solo-text-faint)] opacity-55 sm:opacity-0 sm:group-hover:opacity-100 hover:text-[var(--solo-danger)] shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'notes' && (
                  <div className="space-y-4">
                    {canEditSpace && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => onAddNote(activeSpace.id, 'Note partagée')}
                          className="text-xs font-medium text-[var(--solo-accent)] hover:underline"
                        >
                          + Ajouter une note
                        </button>
                      </div>
                    )}
                    {activeSpace.notes.length === 0 ? (
                      <p className="py-6 text-center text-sm text-[var(--solo-text-muted)]">
                        Aucune note partagée.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {activeSpace.notes.map((note) => (
                          <div
                            key={note.id}
                            className="p-4 rounded-xl border border-[var(--solo-border)] bg-[var(--solo-canvas)] space-y-2"
                          >
                            <input
                              type="text"
                              readOnly={!canEditSpace}
                              value={note.title}
                              onChange={(e) =>
                                onUpdateNote(activeSpace.id, note.id, note.content, e.target.value)
                              }
                              className="w-full bg-transparent font-display text-sm font-semibold text-[var(--solo-text)] focus:outline-none"
                            />
                            <textarea
                              rows={4}
                              readOnly={!canEditSpace}
                              value={note.content}
                              onChange={(e) =>
                                onUpdateNote(activeSpace.id, note.id, e.target.value)
                              }
                              className="w-full bg-transparent text-sm leading-relaxed text-[var(--solo-text-muted)] focus:text-[var(--solo-text)] focus:outline-none resize-y"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'members' && (
                  <div className="space-y-5">
                    {/* Invite Code Box */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-[var(--solo-border)] bg-[var(--solo-canvas)]">
                      <div>
                        <p className="text-xs text-[var(--solo-text-muted)]">Code d’invitation</p>
                        <p className="font-mono-num text-sm font-semibold text-[var(--solo-text)] mt-0.5">
                          {activeSpace.inviteCode}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          aria-label="Copier le code d’invitation"
                          title="Copier le code"
                          className="w-8 h-8 rounded-[10px] solo-btn-secondary flex items-center justify-center"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {isAdminSpace && (
                          <button
                            type="button"
                            onClick={() => onRegenerateCode(activeSpace.id)}
                            title="Régénérer le code"
                            className="w-8 h-8 rounded-[10px] solo-btn-secondary flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Member List */}
                    <div className="divide-y divide-[var(--solo-border)]">
                      {activeSpace.members.map((member) => (
                        <div
                          key={member.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--solo-text)] truncate">
                              {member.name}
                            </p>
                            <p className="text-xs text-[var(--solo-text-faint)] truncate">
                              {member.email}
                            </p>
                          </div>
                          {isAdminSpace ? (
                            <select
                              aria-label={`Rôle de ${member.name}`}
                              value={member.role}
                              onChange={(e) =>
                                onUpdateRole(activeSpace.id, member.id, e.target.value as SharedRole)
                              }
                              className="solo-field"
                            >
                              {(['admin', 'member', 'viewer'] as SharedRole[]).map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs font-medium text-[var(--solo-text-muted)]">
                              {ROLE_LABELS[member.role]}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Add Member Form (local mode only; in cloud mode use invite code) */}
                    {!isSignedIn && (
                    <form
                      onSubmit={handleAddMember}
                      className="pt-3 border-t border-[var(--solo-border)] grid grid-cols-1 sm:grid-cols-4 gap-2"
                    >
                      <input
                        type="text"
                        value={memberName}
                        onChange={(e) => setMemberName(e.target.value)}
                        placeholder="Prénom"
                        className="solo-field"
                      />
                      <input
                        type="email"
                        value={memberEmail}
                        onChange={(e) => setMemberEmail(e.target.value)}
                        placeholder="Email (optionnel)"
                        className="solo-field"
                      />
                      <select
                        value={memberRole}
                        onChange={(e) => setMemberRole(e.target.value as SharedRole)}
                        className="solo-field"
                      >
                        <option value="member">Membre</option>
                        <option value="viewer">Spectateur</option>
                        <option value="admin">Admin</option>
                      </select>
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-3 h-8 rounded-[10px] text-xs font-semibold solo-glass-btn"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Ajouter</span>
                      </button>
                    </form>
                    )}
                  </div>
                )}

                {tab === 'history' && (
                  <div className="space-y-3">
                    {activeSpace.history.length === 0 ? (
                      <p className="text-sm text-[var(--solo-text-muted)]">
                        Aucun événement récent.
                      </p>
                    ) : (
                      activeSpace.history.map((evt) => (
                        <div
                          key={evt.id}
                          className="flex items-center justify-between gap-4 text-sm py-1.5 border-b border-[var(--solo-border)] last:border-b-0"
                        >
                          <span className="flex items-center gap-2 text-[var(--solo-text)] min-w-0">
                            <History className="w-3.5 h-3.5 text-[var(--solo-text-faint)] shrink-0" />
                            <span className="truncate">{evt.text}</span>
                          </span>
                          <span className="text-xs text-[var(--solo-text-faint)] whitespace-nowrap shrink-0 tabular-nums">
                            {formatRelativeTime(evt.at)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
