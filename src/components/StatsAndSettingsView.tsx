import {
  BarChart3,
  Bell,
  BellRing,
  CalendarArrowUp,
  Cloud,
  CloudOff,
  Database,
  Download,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import { SyncStatus } from '../lib/firebaseSync';
import { SyncConflict } from '../store/useSoloStore';
import { PaletteId, SoloProfile, SoloState } from '../types/solo';
import { addDays, fromDayKey, toDayKey } from '../utils/dateUtils';
import {
  exportTasksToIcs,
  getNotificationPermission,
  requestBrowserNotificationPermission,
} from '../utils/reminders';

interface StatsAndSettingsViewProps {
  state: SoloState;
  accountEmail?: string;
  accountName?: string;
  isSignedIn?: boolean;
  syncStatus?: SyncStatus;
  syncConflict?: SyncConflict | null;
  onSignIn?: (email: string, password: string) => Promise<void>;
  onRegister?: (email: string, password: string, name: string) => Promise<void>;
  onResetPassword?: (email: string) => Promise<void>;
  onSignOut?: () => Promise<void>;
  onResolveConflict?: (choice: 'merge' | 'remote' | 'local') => Promise<void>;
  onJoinSpace?: (code: string) => Promise<string>;
  onUpdateProfile: (patch: Partial<SoloProfile>) => void;
  onToggleColorMode: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onClearAll: () => void;
  onTestReminder: () => void;
  onNotify: (msg: string) => void;
}

const PALETTES: { id: PaletteId; label: string; swatch: string }[] = [
  { id: 'opal', label: 'Opal', swatch: '#098884' },
  { id: 'ocean', label: 'Océan', swatch: '#186ea8' },
  { id: 'sage', label: 'Sauge', swatch: '#297a51' },
  { id: 'crimson', label: 'Carmin', swatch: '#c4405b' },
];

type SettingsTab = 'stats' | 'reminders' | 'appearance' | 'data';

export function StatsAndSettingsView({
  state,
  accountEmail = '',
  accountName = '',
  isSignedIn = false,
  syncStatus = 'offline',
  syncConflict = null,
  onSignIn,
  onRegister,
  onResetPassword,
  onSignOut,
  onResolveConflict,
  onJoinSpace,
  onUpdateProfile,
  onToggleColorMode,
  onExportJson,
  onImportJson,
  onClearAll,
  onTestReminder,
  onNotify,
}: StatsAndSettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const todayKey = toDayKey();
  const [tab, setTab] = useState<SettingsTab>('stats');
  const [permState, setPermState] = useState(() => getNotificationPermission());
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinBusy, setJoinBusy] = useState(false);

  const metrics = useMemo(() => {
    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter((t) => t.state === 'completed').length;
    const openTasks = totalTasks - completedTasks;
    const overdueTasks = state.tasks.filter(
      (t) =>
        t.repeat === 'none' &&
        t.state !== 'completed' &&
        t.planDate &&
        t.planDate < todayKey
    ).length;
    const pct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const priorities = [
      { level: 3, label: 'Prioritaire', count: state.tasks.filter((t) => t.importance === 3).length },
      { level: 2, label: 'Normal', count: state.tasks.filter((t) => t.importance === 2).length },
      { level: 1, label: 'Léger', count: state.tasks.filter((t) => t.importance === 1).length },
    ];

    const last7Days = Array.from({ length: 7 }, (_, idx) => {
      const key = addDays(todayKey, idx - 6);
      const d = fromDayKey(key);
      const shortDay = d
        .toLocaleDateString('fr-FR', { weekday: 'short' })
        .replace('.', '')
        .slice(0, 3);
      const doneCount = state.tasks.filter(
        (t) =>
          (t.completedAt && toDayKey(t.completedAt) === key) ||
          t.occurrences?.[key]?.status === 'done'
      ).length;
      return { key, label: shortDay, doneCount };
    });

    const maxDayDone = Math.max(1, ...last7Days.map((d) => d.doneCount));

    return {
      totalTasks,
      completedTasks,
      openTasks,
      overdueTasks,
      pct,
      priorities,
      last7Days,
      maxDayDone,
      notesCount: state.notes.length,
      spacesCount: state.sharedSpaces.length,
    };
  }, [state, todayKey]);

  const handleRequestNotifications = async () => {
    const res = await requestBrowserNotificationPermission();
    setPermState(res);
    if (res === 'granted') {
      onUpdateProfile({ remindersEnabled: true });
      onNotify('Notifications navigateur activées');
    } else if (res === 'denied') {
      onNotify('Autorisation refusée dans le navigateur (les alertes intégrées restent actives)');
    } else {
      onNotify('Les alertes intégrées à Sōlo restent actives');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result || ''));
      } catch {
        onNotify('Fichier JSON invalide');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        await onRegister?.(authEmail, authPassword, authName);
      } else {
        await onSignIn?.(authEmail, authPassword);
      }
      setAuthPassword('');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        setAuthError('Cette adresse possède déjà un compte. Connecte-toi.');
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setAuthError('E-mail ou mot de passe incorrect.');
      } else if (code === 'auth/weak-password') {
        setAuthError('Mot de passe trop court (6 caractères minimum).');
      } else {
        setAuthError('Impossible de continuer pour le moment.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async () => {
    setAuthError('');
    if (!authEmail.trim()) {
      setAuthError('Saisis d’abord ton adresse e-mail.');
      return;
    }
    try {
      await onResetPassword?.(authEmail);
    } catch {
      setAuthError('Impossible d’envoyer le lien de réinitialisation.');
    }
  };

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim() || !onJoinSpace) return;
    setJoinBusy(true);
    try {
      await onJoinSpace(joinCode);
      setJoinCode('');
    } catch (err: unknown) {
      onNotify((err as Error)?.message || 'Code d’invitation invalide');
    } finally {
      setJoinBusy(false);
    }
  };

  const syncLabel =
    syncStatus === 'synced'
      ? 'Synchronisé'
      : syncStatus === 'syncing'
        ? 'Synchronisation…'
        : syncStatus === 'conflict'
          ? 'Choix requis'
          : syncStatus === 'error'
            ? 'Erreur réseau'
            : 'Hors ligne';

  const donutRadius = 38;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset = donutCircumference * (1 - metrics.pct / 100);

  return (
    <div className="h-full w-full max-w-[1040px] mx-auto flex flex-col px-2 sm:px-3.5 md:px-4 pt-1.5 sm:pt-2.5 pb-[58px] md:pb-3 gap-2 overflow-hidden min-w-0">
      {/* Compact Header + Tab Switcher */}
      <div className="shrink-0 flex items-center justify-between gap-2 min-w-0">
        <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-[var(--solo-text)] truncate">
          Bilan &amp; Réglages
        </h1>

        <div className="solo-segmented p-0.5 rounded-[11px] grid grid-cols-4 gap-0.5 shrink-0">
          {(
            [
              { id: 'stats', label: 'Bilan', icon: BarChart3 },
              { id: 'reminders', label: 'Rappels', icon: Bell },
              { id: 'appearance', label: 'Thème', icon: Palette },
              { id: 'data', label: 'Données', icon: Database },
            ] as { id: SettingsTab; label: string; icon: typeof Bell }[]
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                title={item.label}
                onClick={() => setTab(item.id)}
                className={`w-8 sm:w-auto sm:px-2.5 h-7 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold rounded-[8px] transition-colors min-w-0 ${
                  active
                    ? 'solo-glass-lens text-[var(--solo-text)]'
                    : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden solo-scroll space-y-2 pb-1">
        {tab === 'stats' && (
          <>
            {/* Compact KPI Strip */}
            <section
              aria-label="Indicateurs"
              className="grid grid-cols-4 solo-glass rounded-xl divide-x divide-[var(--solo-border)] overflow-hidden"
            >
              {[
                { label: 'À faire', value: metrics.openTasks },
                { label: 'Faites', value: metrics.completedTasks },
                { label: 'Retard', value: metrics.overdueTasks },
                { label: 'Notes', value: metrics.notesCount },
              ].map((item) => (
                <div key={item.label} className="min-w-0 px-2 sm:px-3 py-2">
                  <p className="text-[10px] sm:text-[11px] text-[var(--solo-text-muted)] truncate">{item.label}</p>
                  <p className="mt-0.5 font-display text-base sm:text-xl font-bold text-[var(--solo-text)] tabular-nums">
                    {item.value}
                  </p>
                </div>
              ))}
            </section>

            {/* Progression Donut + Priority Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 min-w-0">
              <section className="min-w-0 solo-glass rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[var(--solo-accent)]">
                    Progression
                  </p>
                  <h2 className="mt-0.5 font-display text-base font-bold text-[var(--solo-text)] tabular-nums truncate">
                    {metrics.pct}% terminées
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[var(--solo-text-muted)] tabular-nums truncate">
                    {metrics.completedTasks}/{metrics.totalTasks} tâches · {metrics.spacesCount}{' '}
                    espace{metrics.spacesCount > 1 ? 's' : ''}
                  </p>
                </div>

                <div className="relative w-18 h-18 shrink-0 flex items-center justify-center">
                  <svg className="w-18 h-18 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                    <circle
                      cx="48"
                      cy="48"
                      r={donutRadius}
                      fill="none"
                      stroke="var(--solo-border)"
                      strokeWidth="8"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={donutRadius}
                      fill="none"
                      stroke="var(--solo-accent)"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={donutCircumference}
                      strokeDashoffset={donutOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute font-mono-num text-xs font-bold text-[var(--solo-text)] tabular-nums">
                    {metrics.pct}%
                  </span>
                </div>
              </section>

              <section className="solo-glass rounded-xl p-3.5 space-y-2">
                <p className="text-[11px] font-medium text-[var(--solo-text-muted)]">
                  Par priorité
                </p>
                <div className="space-y-1.5">
                  {metrics.priorities.map((item) => {
                    const width =
                      metrics.totalTasks > 0
                        ? Math.round((item.count / metrics.totalTasks) * 100)
                        : 0;
                    return (
                      <div key={item.level} className="flex items-center gap-2.5 text-[11px]">
                        <span className="w-16 text-[var(--solo-text-muted)]">{item.label}</span>
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--solo-surface-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${width}%`,
                              background:
                                item.level === 3 ? 'var(--solo-danger)' : 'var(--solo-accent)',
                            }}
                          />
                        </div>
                        <span className="w-5 text-right font-mono-num font-semibold text-[var(--solo-text)] tabular-nums">
                          {item.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Compact 7-Day Rhythm */}
            <section className="solo-glass rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-[var(--solo-text-muted)] mb-2.5">
                Rythme des 7 derniers jours
              </p>
              <div className="grid grid-cols-7 gap-1.5 items-end h-16">
                {metrics.last7Days.map((day) => {
                  const hPct = Math.max(12, Math.round((day.doneCount / metrics.maxDayDone) * 100));
                  const isToday = day.key === todayKey;
                  return (
                    <div key={day.key} className="flex flex-col items-center gap-1 h-full justify-end">
                      <span className="font-mono-num text-[10px] text-[var(--solo-text-faint)] tabular-nums">
                        {day.doneCount > 0 ? day.doneCount : ''}
                      </span>
                      <div
                        className="w-full max-w-[26px] rounded-md transition-all duration-300"
                        style={{
                          height: `${day.doneCount > 0 ? hPct : 14}%`,
                          background:
                            day.doneCount > 0
                              ? 'var(--solo-accent)'
                              : 'var(--solo-surface-subtle)',
                        }}
                      />
                      <span
                        className={`text-[10px] capitalize ${
                          isToday
                            ? 'font-semibold text-[var(--solo-accent)]'
                            : 'text-[var(--solo-text-muted)]'
                        }`}
                      >
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {tab === 'reminders' && (
          <div className="space-y-2.5">
            <section className="solo-glass rounded-xl divide-y divide-[var(--solo-border)]">
              <div className="p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="font-display text-xs sm:text-sm font-semibold text-[var(--solo-text)] flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-[var(--solo-accent)]" />
                    <span>Notifications &amp; rappels</span>
                  </p>
                  <p className="text-[11px] text-[var(--solo-text-muted)] mt-0.5">
                    {permState === 'granted'
                      ? 'Notifications navigateur actives'
                      : permState === 'denied'
                        ? 'Navigateur bloqué (alertes Sōlo actives)'
                        : 'Alertes Sōlo prêtes'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={handleRequestNotifications}
                    aria-label="Activer les notifications"
                    title="Activer les notifications"
                    className="inline-flex items-center justify-center gap-1.5 px-3 h-8 rounded-[10px] text-[11px] font-semibold whitespace-nowrap solo-glass-btn"
                  >
                    <Bell className="w-3.5 h-3.5 shrink-0" />
                    <span>Activer</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={onTestReminder}
                    aria-label="Tester un rappel"
                    title="Tester un rappel"
                    className="inline-flex items-center justify-center gap-1.5 w-8 sm:w-auto sm:px-2.5 h-8 rounded-[10px] solo-btn-secondary text-[11px] font-medium whitespace-nowrap"
                  >
                    <BellRing className="w-3.5 h-3.5 text-[var(--solo-accent)] shrink-0" />
                    <span className="hidden sm:inline">Tester</span>
                  </motion.button>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={state.profile.remindersEnabled}
                onClick={() => onUpdateProfile({ remindersEnabled: !state.profile.remindersEnabled })}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
              >
                <div>
                  <p className="text-xs sm:text-sm font-medium text-[var(--solo-text)]">
                    Rappels dans Sōlo activés
                  </p>
                  <p className="text-[11px] text-[var(--solo-text-muted)]">
                    Alerte flottante avant chaque horaire (trajet inclus).
                  </p>
                </div>
                <span className="solo-switch" data-checked={state.profile.remindersEnabled}>
                  <span className="solo-switch-thumb" />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={state.profile.privateReminders}
                onClick={() => onUpdateProfile({ privateReminders: !state.profile.privateReminders })}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
              >
                <div>
                  <p className="text-xs sm:text-sm font-medium text-[var(--solo-text)]">
                    Mode discret (masquer le titre)
                  </p>
                  <p className="text-[11px] text-[var(--solo-text-muted)]">
                    Affiche simplement « Rappel Sōlo » sur l’écran verrouillé.
                  </p>
                </div>
                <span className="solo-switch" data-checked={state.profile.privateReminders}>
                  <span className="solo-switch-thumb" />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={state.profile.reminderSound}
                onClick={() => onUpdateProfile({ reminderSound: !state.profile.reminderSound })}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-2">
                  <Volume2 className="w-3.5 h-3.5 text-[var(--solo-text-muted)] shrink-0" />
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-[var(--solo-text)]">
                      Carillon doux
                    </p>
                    <p className="text-[11px] text-[var(--solo-text-muted)]">
                      Deux notes calmes lors d’un rappel.
                    </p>
                  </div>
                </div>
                <span className="solo-switch" data-checked={state.profile.reminderSound}>
                  <span className="solo-switch-thumb" />
                </span>
              </button>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <p className="text-xs sm:text-sm font-medium text-[var(--solo-text)]">
                  Délai par défaut
                </p>
                <select
                  value={state.profile.defaultReminderMin}
                  onChange={(e) =>
                    onUpdateProfile({ defaultReminderMin: Number(e.target.value) })
                  }
                  className="solo-field"
                >
                  <option value={0}>À l’heure pile</option>
                  <option value={10}>10 min avant</option>
                  <option value={15}>15 min avant</option>
                  <option value={30}>30 min avant</option>
                  <option value={60}>1 heure avant</option>
                </select>
              </div>
            </section>

            {/* Native Mobile Calendar ICS Export */}
            <section className="solo-glass rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-xs sm:text-sm font-semibold text-[var(--solo-text)]">
                  Alertes app fermée (.ics)
                </p>
                <p className="text-[11px] text-[var(--solo-text-muted)] mt-0.5">
                  Exporte 12 mois vers Calendrier Apple / Google Agenda.
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  exportTasksToIcs(state.tasks);
                  onNotify('Agenda .ics exporté');
                }}
                aria-label="Exporter 12 mois (.ics)"
                title="Exporter 12 mois (.ics)"
                className="inline-flex items-center justify-center gap-1.5 w-8 sm:w-auto sm:px-3 h-8 rounded-[10px] solo-btn-secondary text-xs font-medium whitespace-nowrap shrink-0"
              >
                <CalendarArrowUp className="w-3.5 h-3.5 text-[var(--solo-accent)]" />
                <span className="hidden sm:inline">Exporter .ics</span>
              </motion.button>
            </section>
          </div>
        )}

        {tab === 'appearance' && (
          <section className="solo-glass rounded-xl divide-y divide-[var(--solo-border)]">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <p className="font-display text-xs sm:text-sm font-semibold text-[var(--solo-text)]">Prénom</p>
              <input
                type="text"
                value={state.profile.name}
                onChange={(e) => onUpdateProfile({ name: e.target.value })}
                placeholder="Ex. Soren"
                className="w-40 sm:w-52 solo-field"
              />
            </div>

            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <p className="font-display text-xs sm:text-sm font-semibold text-[var(--solo-text)]">
                Apparence
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={onToggleColorMode}
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[10px] solo-btn-secondary text-xs font-medium"
              >
                {state.profile.colorMode === 'dark' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[var(--solo-accent)]" />
                    <span>Sombre</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[var(--solo-accent)]" />
                    <span>Clair</span>
                  </>
                )}
              </motion.button>
            </div>

            <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-xs sm:text-sm font-semibold text-[var(--solo-text)]">Teinte</p>
              <div className="flex items-center gap-1.5 flex-wrap">
                {PALETTES.map((p) => {
                  const active = state.profile.palette === p.id;
                  return (
                    <motion.button
                      key={p.id}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => onUpdateProfile({ palette: p.id })}
                      className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[10px] text-[11px] font-medium ${
                        active
                          ? 'solo-btn-secondary-active'
                          : 'solo-btn-secondary text-[var(--solo-text-muted)]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: p.swatch }}
                        aria-hidden="true"
                      />
                      <span>{p.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <p className="font-display text-xs sm:text-sm font-semibold text-[var(--solo-text)]">
                Plage horaire
              </p>
              <div className="flex items-center gap-1.5 text-xs font-mono-num">
                <select
                  aria-label="Heure de début"
                  value={state.profile.dayStartHour}
                  onChange={(e) => onUpdateProfile({ dayStartHour: Number(e.target.value) })}
                  className="solo-field font-mono-num"
                >
                  {[0, 5, 6, 7, 8, 9, 10].map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
                <span className="text-[var(--solo-text-faint)]">–</span>
                <select
                  aria-label="Heure de fin"
                  value={state.profile.dayEndHour}
                  onChange={(e) => onUpdateProfile({ dayEndHour: Number(e.target.value) })}
                  className="solo-field font-mono-num"
                >
                  {[19, 20, 21, 22, 23].map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>
        )}

        {tab === 'data' && (
          <div className="space-y-3 overflow-y-auto solo-scroll pr-0.5">
            {/* Compte & Synchronisation Firebase */}
            <section className="solo-glass rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-semibold text-[var(--solo-text)]">
                      Compte Sōlo &amp; Cloud
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
                        isSignedIn
                          ? 'bg-[var(--solo-accent-soft)] text-[var(--solo-accent)]'
                          : 'bg-[var(--solo-surface-subtle)] text-[var(--solo-text-muted)]'
                      }`}
                    >
                      {isSignedIn ? (
                        <Cloud className="w-3 h-3" />
                      ) : (
                        <CloudOff className="w-3 h-3" />
                      )}
                      <span>{syncLabel}</span>
                    </span>
                  </div>
                  <p className="text-xs text-[var(--solo-text-muted)] mt-1 leading-relaxed">
                    {isSignedIn
                      ? 'Tes tâches, notes et espaces partagés sont synchronisés en temps réel.'
                      : 'Connecte-toi pour retrouver tes données sur tous tes appareils et partager des espaces.'}
                  </p>
                </div>
              </div>

              {isSignedIn ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-[var(--solo-border)] bg-[var(--solo-canvas)]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold solo-glass-btn shrink-0">
                        <UserCheck className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-[var(--solo-text)] truncate">
                          {accountName || state.profile.name || 'Membre Sōlo'}
                        </p>
                        <p className="text-[11px] text-[var(--solo-text-muted)] truncate">
                          {accountEmail}
                        </p>
                      </div>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => onSignOut?.()}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[10px] solo-btn-secondary text-xs font-medium shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Déconnexion</span>
                    </motion.button>
                  </div>

                  {syncConflict && (
                    <div className="p-3.5 rounded-xl border border-[var(--solo-accent)] bg-[var(--solo-accent-soft)]/40 space-y-2.5">
                      <p className="font-display text-xs font-semibold text-[var(--solo-text)]">
                        Données détectées des deux côtés ({syncConflict.local.tasks.length + syncConflict.local.notes.length} locales · {syncConflict.remote.tasks.length + syncConflict.remote.notes.length} en ligne)
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onResolveConflict?.('merge')}
                          className="px-3 h-8 rounded-[10px] text-xs font-semibold solo-glass-btn"
                        >
                          Fusionner les deux
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveConflict?.('remote')}
                          className="px-3 h-8 rounded-[10px] text-xs font-medium solo-btn-secondary"
                        >
                          Garder le compte
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveConflict?.('local')}
                          className="px-3 h-8 rounded-[10px] text-xs font-medium solo-btn-secondary"
                        >
                          Garder cet appareil
                        </button>
                      </div>
                    </div>
                  )}

                  {onJoinSpace && (
                    <form onSubmit={handleJoinByCode} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="Rejoindre un espace (code d’invitation)…"
                        maxLength={24}
                        className="flex-1 min-w-0 solo-field font-mono-num"
                      />
                      <button
                        type="submit"
                        disabled={joinBusy || !joinCode.trim()}
                        className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[10px] text-xs font-semibold solo-glass-btn shrink-0 disabled:opacity-50"
                      >
                        {joinBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                        <span>Rejoindre</span>
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <form onSubmit={handleAuthSubmit} className="space-y-2.5">
                  <div className="solo-segmented p-0.5 rounded-[10px] inline-grid grid-cols-2 gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError('');
                      }}
                      className={`px-3 h-7 rounded-[8px] text-[11px] font-semibold transition-colors ${
                        authMode === 'login'
                          ? 'solo-glass-lens text-[var(--solo-text)]'
                          : 'text-[var(--solo-text-muted)]'
                      }`}
                    >
                      Se connecter
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setAuthError('');
                      }}
                      className={`px-3 h-7 rounded-[8px] text-[11px] font-semibold transition-colors ${
                        authMode === 'register'
                          ? 'solo-glass-lens text-[var(--solo-text)]'
                          : 'text-[var(--solo-text-muted)]'
                      }`}
                    >
                      Créer un compte
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {authMode === 'register' && (
                      <input
                        type="text"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Prénom ou pseudo"
                        maxLength={40}
                        className="solo-field sm:col-span-2"
                      />
                    )}
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="Adresse e-mail"
                      autoComplete="email"
                      className="solo-field"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Mot de passe (6+ car.)"
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                      className="solo-field"
                    />
                  </div>

                  {authError && (
                    <p className="text-xs text-[var(--solo-danger)]" role="alert">
                      {authError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      className="text-[11px] font-medium text-[var(--solo-text-muted)] hover:text-[var(--solo-accent)]"
                    >
                      Mot de passe oublié ?
                    </button>
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="px-4 h-8 rounded-[10px] text-xs font-semibold solo-glass-btn disabled:opacity-50"
                    >
                      {authBusy
                        ? 'Patiente…'
                        : authMode === 'register'
                          ? 'Créer mon compte'
                          : 'Se connecter'}
                    </button>
                  </div>
                </form>
              )}
            </section>

            <section className="solo-glass rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <p className="font-display text-sm font-semibold text-[var(--solo-text)]">
                Données locales &amp; sauvegarde
              </p>
              <p className="text-xs text-[var(--solo-text-muted)] mt-1 leading-relaxed">
                Enregistré automatiquement dans ton navigateur (clé compatible{' '}
                <code className="font-mono-num">nova_tasks_v5</code>). Tu peux importer directement
                une sauvegarde JSON exportée depuis ton ancienne version de Sōlo.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={onExportJson}
                aria-label="Exporter en JSON"
                title="Exporter en JSON"
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[10px] solo-btn-secondary text-xs font-medium whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Exporter</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Importer une sauvegarde Sōlo"
                title="Importer une sauvegarde Sōlo"
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[10px] solo-btn-secondary text-xs font-medium whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>Importer</span>
              </motion.button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={onClearAll}
                aria-label="Vider l’espace"
                title="Vider l’espace"
                className="inline-flex items-center justify-center gap-1.5 w-8 sm:w-auto sm:px-3 h-8 rounded-[10px] border border-transparent hover:border-[var(--solo-danger)] text-xs font-medium text-[var(--solo-danger)] hover:bg-[var(--solo-danger-soft)] sm:ml-auto whitespace-nowrap transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Vider</span>
              </motion.button>
            </div>
          </section>
          </div>
        )}
      </div>
    </div>
  );
}
