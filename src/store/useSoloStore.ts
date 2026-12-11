import { User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SyncStatus,
  addCloudSharedNote,
  addCloudSharedTask,
  createCloudWorkspace,
  deleteCloudSharedTask,
  fetchPersonalState,
  hasPersonalData,
  joinCloudWorkspaceByCode,
  mergePersonalStates,
  regenerateCloudInviteCode,
  registerWithEmail,
  savePersonalState,
  sendPasswordReset,
  signInWithEmail,
  signOutAccount,
  subscribeAuth,
  subscribePersonalDoc,
  subscribeUserWorkspaces,
  subscribeWorkspaceDetails,
  toggleCloudSharedTask,
  touchUserDoc,
  updateCloudMemberRole,
  updateCloudSharedNote,
} from '../lib/firebaseSync';
import {
  ColorMode,
  LifeMode,
  NoteFont,
  PaletteId,
  SharedRole,
  SharedSpace,
  SoloNote,
  SoloProfile,
  SoloState,
  SoloTask,
  TaskImportance,
  TaskKind,
  TaskLifeMode,
} from '../types/solo';
import { addDays, toDayKey } from '../utils/dateUtils';

const STORAGE_KEY = 'nova_tasks_v5';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 12; i++) {
    if (i > 0 && i % 4 === 0) out += '-';
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function defaultProfile(): SoloProfile {
  return {
    name: '',
    lifeMode: 'all',
    palette: 'opal',
    colorMode: 'light',
    dayStartHour: 0,
    dayEndHour: 23,
    showCompletedToday: true,
    remindersEnabled: true,
    privateReminders: false,
    reminderSound: true,
    defaultReminderMin: 15,
  };
}

function createInitialSeed(): SoloState {
  const today = toDayKey();
  const tomorrow = addDays(today, 1);
  const inTwoDays = addDays(today, 2);
  const now = Date.now();

  const tasks: SoloTask[] = [
    {
      id: uid('t'),
      title: 'Finaliser la présentation du projet',
      description: 'Relire les 3 dernières slides et vérifier les chiffres clés avant le point.',
      importance: 3,
      state: 'inprogress',
      kind: 'task',
      lifeMode: 'pro',
      planDate: today,
      planTime: '10:00',
      durationMin: 60,
      reminderMin: 15,
      travelMin: 0,
      optional: false,
      repeat: 'none',
      location: '',
      steps: [
        { id: uid('s'), title: 'Mettre à jour les captures d’écran', done: true },
        { id: uid('s'), title: 'Simplifier la slide de conclusion', done: false },
        { id: uid('s'), title: 'Exporter en PDF', done: false },
      ],
      tags: ['projet'],
      createdAt: now - 7200_000,
      updatedAt: now - 3600_000,
    },
    {
      id: uid('t'),
      title: 'Déjeuner avec Camille',
      description: 'Bistrot du coin, confirmer à midi.',
      importance: 2,
      state: 'inprogress',
      kind: 'appointment',
      lifeMode: 'personal',
      planDate: today,
      planTime: '12:30',
      durationMin: 60,
      reminderMin: 15,
      travelMin: 15,
      optional: false,
      repeat: 'none',
      location: 'Rue des Archives, Paris',
      steps: [],
      tags: ['proches'],
      createdAt: now - 86400_000,
      updatedAt: now - 86400_000,
    },
    {
      id: uid('t'),
      title: 'Session sport — 40 min',
      description: '',
      importance: 2,
      state: 'inprogress',
      kind: 'task',
      lifeMode: 'personal',
      planDate: today,
      planTime: '18:00',
      durationMin: 45,
      reminderMin: 15,
      travelMin: 0,
      optional: true,
      repeat: 'weekdays',
      location: '',
      steps: [],
      tags: ['routine'],
      occurrences: {},
      createdAt: now - 172800_000,
      updatedAt: now - 172800_000,
    },
    {
      id: uid('t'),
      title: 'Répondre aux mails en attente',
      description: 'Faire le tri rapide de la boîte de réception.',
      importance: 2,
      state: 'inprogress',
      kind: 'task',
      lifeMode: 'pro',
      planDate: today,
      planTime: '',
      durationMin: 30,
      reminderMin: -1,
      travelMin: 0,
      optional: false,
      repeat: 'none',
      location: '',
      steps: [],
      tags: ['admin'],
      createdAt: now - 5000_000,
      updatedAt: now - 5000_000,
    },
    {
      id: uid('t'),
      title: 'Prendre rendez-vous chez l’ophtalmo',
      description: '',
      importance: 1,
      state: 'inprogress',
      kind: 'task',
      lifeMode: 'personal',
      planDate: '',
      planTime: '',
      durationMin: 15,
      reminderMin: -1,
      travelMin: 0,
      optional: false,
      repeat: 'none',
      location: '',
      steps: [],
      tags: ['santé'],
      createdAt: now - 40000_000,
      updatedAt: now - 40000_000,
    },
    {
      id: uid('t'),
      title: 'Préparer le sac pour le week-end',
      description: '',
      importance: 2,
      state: 'inprogress',
      kind: 'task',
      lifeMode: 'personal',
      planDate: tomorrow,
      planTime: '',
      durationMin: 30,
      reminderMin: -1,
      travelMin: 0,
      optional: false,
      repeat: 'none',
      location: '',
      steps: [],
      tags: ['week-end'],
      createdAt: now - 20000_000,
      updatedAt: now - 20000_000,
    },
    {
      id: uid('t'),
      title: 'Point hebdomadaire d’équipe',
      description: 'Revue rapide des priorités de la semaine.',
      importance: 2,
      state: 'inprogress',
      kind: 'appointment',
      lifeMode: 'pro',
      planDate: inTwoDays,
      planTime: '11:00',
      durationMin: 45,
      reminderMin: 10,
      travelMin: 0,
      optional: false,
      repeat: 'weekly',
      location: 'Visio',
      steps: [],
      tags: ['équipe'],
      occurrences: {},
      createdAt: now - 90000_000,
      updatedAt: now - 90000_000,
    },
  ];

  const notes: SoloNote[] = [
    {
      id: uid('n'),
      title: 'Idées pour la semaine',
      content:
        'Un endroit simple pour poser ce qui te passe par la tête sans réfléchir à la mise en page.\n\n- [ ] Tester la capture rapide avec "demain 15h !"\n- [ ] Activer les rappels dans Bilan & Réglages\n- [x] Garder l’essentiel sous les yeux\n\nAstuce : clique sur « Aujourd’hui » à côté d’une ligne à cocher pour l’envoyer directement dans ta journée.',
      pinned: true,
      font: 'sans',
      tags: ['accueil'],
      lifeMode: 'personal',
      createdAt: now - 86400_000,
      updatedAt: now - 1800_000,
    },
    {
      id: uid('n'),
      title: 'Notre liste de films',
      content:
        '## À regarder bientôt\n- [ ] Past Lives\n- [ ] Anatomie d’une chute\n- [ ] Severance (saison 2)\n\n## On en a pensé quoi ?\n> Demander à Léo le titre du documentaire sur le design japonais.',
      pinned: false,
      font: 'sans',
      tags: ['films'],
      lifeMode: 'personal',
      createdAt: now - 200000_000,
      updatedAt: now - 54000_000,
    },
  ];

  const sharedSpaces: SharedSpace[] = [
    {
      id: uid('sp'),
      name: 'Appart & Week-ends',
      description: 'Courses, petites tâches communes et idées de sorties.',
      inviteCode: generateInviteCode(),
      members: [
        { id: uid('m'), name: 'Toi', email: 'local@solo.app', role: 'admin' },
        { id: uid('m'), name: 'Camille', email: 'camille@exemple.fr', role: 'member' },
      ],
      tasks: [
        {
          id: uid('st'),
          title: 'Réserver les billets de train pour vendredi',
          description: '',
          importance: 3,
          state: 'inprogress',
          kind: 'task',
          lifeMode: 'personal',
          planDate: tomorrow,
          planTime: '',
          durationMin: 20,
          reminderMin: -1,
          travelMin: 0,
          optional: false,
          repeat: 'none',
          location: '',
          steps: [],
          tags: ['voyage'],
          createdAt: now - 40000_000,
          updatedAt: now - 40000_000,
        },
        {
          id: uid('st'),
          title: 'Passer prendre du café en grains',
          description: '',
          importance: 1,
          state: 'completed',
          kind: 'task',
          lifeMode: 'personal',
          planDate: today,
          planTime: '',
          durationMin: 15,
          reminderMin: -1,
          travelMin: 0,
          optional: false,
          repeat: 'none',
          location: '',
          steps: [],
          tags: ['courses'],
          createdAt: now - 60000_000,
          updatedAt: now - 10000_000,
          completedAt: now - 10000_000,
        },
      ],
      notes: [
        {
          id: uid('sn'),
          title: 'Liste de courses partagée',
          content: '- [ ] Café en grains\n- [ ] Pain au levain\n- [x] Huile d’olive\n- [ ] Citrons bio',
          pinned: true,
          font: 'sans',
          tags: ['courses'],
          lifeMode: 'personal',
          createdAt: now - 50000_000,
          updatedAt: now - 12000_000,
        },
      ],
      history: [
        { id: uid('h'), text: 'Camille a coché « Passer prendre du café en grains »', at: now - 10000_000 },
        { id: uid('h'), text: 'Espace « Appart & Week-ends » créé', at: now - 60000_000 },
      ],
      createdAt: now - 60000_000,
    },
  ];

  return {
    version: 8,
    profile: defaultProfile(),
    tasks,
    notes,
    sharedSpaces,
    seeded: true,
    updatedAt: now,
  };
}

/**
 * Normalizes either our state or a legacy Sōlo `nova_tasks_v5` export/storage object.
 */
export function normalizeIncomingState(raw: unknown): SoloState {
  if (!raw || typeof raw !== 'object') return createInitialSeed();
  const data = raw as Record<string, unknown>;
  const now = Date.now();

  const rawProfile = (data.profile && typeof data.profile === 'object' ? data.profile : {}) as Record<string, unknown>;
  const rawSettings = (data.settings && typeof data.settings === 'object' ? data.settings : {}) as Record<string, unknown>;
  const legacyTheme = String(rawProfile.theme || rawSettings.uiTheme || '');
  const inferredDark: ColorMode =
    rawProfile.colorMode === 'dark' || legacyTheme.includes('dark') ? 'dark' : 'light';
  const inferredPalette: PaletteId =
    rawProfile.palette === 'ocean' || legacyTheme.includes('ocean')
      ? 'ocean'
      : rawProfile.palette === 'crimson' || legacyTheme.includes('crimson')
        ? 'crimson'
        : rawProfile.palette === 'sage'
          ? 'sage'
          : 'opal';

  const rawVersion = typeof data.version === 'number' ? data.version : 0;
  const rawStart = typeof rawProfile.dayStartHour === 'number' ? rawProfile.dayStartHour : 0;
  const rawEnd = typeof rawProfile.dayEndHour === 'number' ? rawProfile.dayEndHour : 23;
  const isLegacyDefaultHours = rawVersion < 8 && rawStart === 8 && rawEnd === 21;

  const profile: SoloProfile = {
    name: typeof rawProfile.name === 'string' ? rawProfile.name : '',
    lifeMode:
      rawProfile.lifeMode === 'personal' || rawProfile.lifeMode === 'pro' ? rawProfile.lifeMode : 'all',
    palette: inferredPalette,
    colorMode: inferredDark,
    dayStartHour: isLegacyDefaultHours ? 0 : rawStart,
    dayEndHour: isLegacyDefaultHours ? 23 : rawEnd,
    showCompletedToday:
      typeof rawProfile.showCompletedToday === 'boolean' ? rawProfile.showCompletedToday : true,
    remindersEnabled:
      typeof rawProfile.remindersEnabled === 'boolean'
        ? rawProfile.remindersEnabled
        : typeof rawSettings.openAppReminders === 'boolean'
          ? rawSettings.openAppReminders
          : true,
    privateReminders:
      typeof rawProfile.privateReminders === 'boolean'
        ? rawProfile.privateReminders
        : Boolean(rawSettings.privateReminders),
    reminderSound:
      typeof rawProfile.reminderSound === 'boolean' ? rawProfile.reminderSound : true,
    defaultReminderMin:
      typeof rawProfile.defaultReminderMin === 'number' ? rawProfile.defaultReminderMin : 15,
  };

  const rawTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const tasks: SoloTask[] = rawTasks.map((item) => {
    const t = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const deadlineTs = typeof t.deadlineTs === 'number' && t.deadlineTs > 0 ? t.deadlineTs : 0;
    const planDate =
      typeof t.planDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.planDate)
        ? t.planDate
        : deadlineTs
          ? toDayKey(deadlineTs)
          : '';
    const planTime =
      typeof t.planTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t.planTime)
        ? t.planTime
        : '';
    const imp = Number(t.importance);
    const importance: TaskImportance = imp === 1 || imp === 3 ? imp : 2;
    const rawSteps = Array.isArray(t.steps) ? t.steps : [];

    return {
      id: typeof t.id === 'string' && t.id ? t.id : uid('t'),
      title: typeof t.title === 'string' ? t.title : 'Sans titre',
      description: typeof t.description === 'string' ? t.description : '',
      importance,
      state: t.state === 'completed' ? 'completed' : 'inprogress',
      kind: t.kind === 'appointment' ? 'appointment' : 'task',
      lifeMode: t.lifeMode === 'pro' ? 'pro' : 'personal',
      planDate,
      planTime,
      durationMin: typeof t.durationMin === 'number' && t.durationMin >= 15 ? t.durationMin : 30,
      reminderMin:
        typeof t.reminderMin === 'number' ? t.reminderMin : planTime ? profile.defaultReminderMin : -1,
      travelMin: typeof t.travelMin === 'number' && t.travelMin >= 0 ? t.travelMin : 0,
      optional: Boolean(t.optional),
      repeat:
        t.repeat === 'daily' ||
        t.repeat === 'weekdays' ||
        t.repeat === 'weekly' ||
        t.repeat === 'monthly'
          ? t.repeat
          : 'none',
      location: typeof t.location === 'string' ? t.location : '',
      steps: rawSteps.map((s) => {
        const st = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
        return {
          id: typeof st.id === 'string' && st.id ? st.id : uid('s'),
          title: typeof st.title === 'string' ? st.title : typeof st.text === 'string' ? st.text : '',
          done: Boolean(st.done),
        };
      }),
      tags: Array.isArray(t.tags) ? t.tags.filter((x): x is string => typeof x === 'string') : [],
      occurrences:
        t.occurrences && typeof t.occurrences === 'object'
          ? (t.occurrences as Record<string, { status: 'done' | 'open' | 'skipped' }>)
          : undefined,
      createdAt: typeof t.createdAt === 'number' ? t.createdAt : now,
      updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : now,
      completedAt: typeof t.completedAt === 'number' ? t.completedAt : undefined,
    };
  });

  const rawNotes = Array.isArray(data.notes) ? data.notes : [];
  const notes: SoloNote[] = rawNotes.map((item) => {
    const n = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const font: NoteFont = n.font === 'serif' ? 'serif' : 'sans';
    return {
      id: typeof n.id === 'string' && n.id ? n.id : uid('n'),
      title: typeof n.title === 'string' ? n.title : 'Note sans titre',
      content:
        typeof n.content === 'string'
          ? n.content
          : typeof n.body === 'string'
            ? n.body
            : '',
      pinned: Boolean(n.pinned),
      font,
      tags: Array.isArray(n.tags) ? n.tags.filter((x): x is string => typeof x === 'string') : [],
      lifeMode: n.lifeMode === 'pro' ? 'pro' : 'personal',
      createdAt: typeof n.createdAt === 'number' ? n.createdAt : now,
      updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : now,
    };
  });

  const sharedSpaces = Array.isArray(data.sharedSpaces)
    ? (data.sharedSpaces as SharedSpace[])
    : [];

  return {
    version: 8,
    profile,
    tasks,
    notes,
    sharedSpaces,
    seeded: Boolean(data.seeded),
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : now,
  };
}

function loadFromStorage(): SoloState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSeed();
    const parsed = JSON.parse(raw);
    return normalizeIncomingState(parsed);
  } catch {
    return createInitialSeed();
  }
}

export interface ToastMessage {
  id: string;
  text: string;
  canUndo?: boolean;
}

export interface SyncConflict {
  local: SoloState;
  remote: SoloState;
  remoteRevision: number;
}

export function useSoloStore() {
  const [state, setState] = useState<SoloState>(() => loadFromStorage());
  const [undoSnapshot, setUndoSnapshot] = useState<SoloState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline');
  const [syncConflict, setSyncConflict] = useState<SyncConflict | null>(null);
  const [activeSharedSpaceId, setActiveSharedSpaceId] = useState<string | null>(null);
  const [pendingInviteCode, setPendingInviteCode] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get('invite')?.toUpperCase() || '';
    } catch {
      return '';
    }
  });

  const stateRef = useRef(state);
  stateRef.current = state;
  const firebaseUserRef = useRef<User | null>(null);
  firebaseUserRef.current = firebaseUser;
  const syncReadyRef = useRef(false);
  const personalRevisionRef = useRef(0);
  const personalSaveTimerRef = useRef<number | null>(null);
  const sharedNoteTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.profile.colorMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (state.profile.palette === 'opal') {
      root.removeAttribute('data-palette');
    } else {
      root.setAttribute('data-palette', state.profile.palette);
    }
  }, [state.profile.colorMode, state.profile.palette]);

  const showToast = useCallback((text: string, canUndo = false) => {
    const id = uid('toast');
    setToast({ id, text, canUndo });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4200);
  }, []);

  const schedulePersonalCloudSave = useCallback((nextState: SoloState) => {
    const user = firebaseUserRef.current;
    if (!user || !syncReadyRef.current) return;
    if (personalSaveTimerRef.current) {
      window.clearTimeout(personalSaveTimerRef.current);
    }
    setSyncStatus('syncing');
    personalSaveTimerRef.current = window.setTimeout(async () => {
      const currentUser = firebaseUserRef.current;
      if (!currentUser || !syncReadyRef.current) return;
      try {
        const nextRev = await savePersonalState(
          currentUser.uid,
          nextState,
          personalRevisionRef.current
        );
        personalRevisionRef.current = nextRev;
        setSyncStatus('synced');
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === 'solo/sync-conflict') {
          syncReadyRef.current = false;
          setSyncStatus('conflict');
          showToast('Un autre appareil a modifié tes données. Rapproche-les dans Réglages.');
          try {
            const remoteRes = await fetchPersonalState(currentUser.uid);
            if (remoteRes.personalState) {
              const normalizedRemote: SoloState = {
                ...normalizeIncomingState(remoteRes.personalState),
                sharedSpaces: stateRef.current.sharedSpaces,
                seeded: false,
              };
              setSyncConflict({
                local: stateRef.current,
                remote: normalizedRemote,
                remoteRevision: remoteRes.personalRevision,
              });
            }
          } catch {
            // ignore
          }
        } else if (code === 'solo/size-limit') {
          setSyncStatus('error');
          showToast('Sauvegarde cloud trop volumineuse (> 850 Ko).');
        } else {
          setSyncStatus('error');
        }
      }
    }, 1200);
  }, [showToast]);

  const mutate = useCallback(
    (
      updater: (prev: SoloState) => SoloState,
      toastMsg?: string,
      allowUndo = false,
      options?: { skipCloudPersonal?: boolean }
    ) => {
      setState((prev) => {
        if (allowUndo) setUndoSnapshot(prev);
        const next = { ...updater(prev), updatedAt: Date.now() };
        if (!options?.skipCloudPersonal) {
          schedulePersonalCloudSave(next);
        }
        return next;
      });
      if (toastMsg) showToast(toastMsg, allowUndo);
    },
    [showToast, schedulePersonalCloudSave]
  );

  // Firebase Auth & Real-time Sync
  useEffect(() => {
    let personalUnsub: (() => void) | null = null;
    let workspacesUnsub: (() => void) | null = null;
    let active = true;

    const authUnsub = subscribeAuth(async (user) => {
      if (!active) return;
      if (personalUnsub) {
        personalUnsub();
        personalUnsub = null;
      }
      if (workspacesUnsub) {
        workspacesUnsub();
        workspacesUnsub = null;
      }
      if (personalSaveTimerRef.current) {
        window.clearTimeout(personalSaveTimerRef.current);
        personalSaveTimerRef.current = null;
      }

      syncReadyRef.current = false;
      setFirebaseUser(user);

      if (!user) {
        personalRevisionRef.current = 0;
        setSyncStatus('offline');
        setSyncConflict(null);
        return;
      }

      setSyncStatus('syncing');
      touchUserDoc(user).catch(() => {});

      try {
        const remote = await fetchPersonalState(user.uid);
        if (!active) return;
        personalRevisionRef.current = remote.personalRevision;
        const local = stateRef.current;

        if (remote.personalState) {
          const normalizedRemote: SoloState = {
            ...normalizeIncomingState(remote.personalState),
            sharedSpaces: local.sharedSpaces,
            seeded: false,
          };

          const localHasRealData = hasPersonalData(local);
          const remoteHasRealData =
            normalizedRemote.tasks.length > 0 ||
            normalizedRemote.notes.length > 0 ||
            Boolean(normalizedRemote.profile.name);
          const looksSameTimestamp =
            Math.abs((local.updatedAt || 0) - (normalizedRemote.updatedAt || 0)) < 3000 &&
            local.tasks.length === normalizedRemote.tasks.length &&
            local.notes.length === normalizedRemote.notes.length;

          if (localHasRealData && remoteHasRealData && !looksSameTimestamp) {
            setSyncConflict({
              local,
              remote: normalizedRemote,
              remoteRevision: remote.personalRevision,
            });
            setSyncStatus('conflict');
          } else {
            // Never inject initial seed when Firestore already has personalState (even empty)
            setState(normalizedRemote);
            syncReadyRef.current = true;
            setSyncStatus('synced');
          }
        } else {
          // Brand new account: persist local data (with seeded=false) as initial cloud state
          const initialCloud: SoloState = {
            ...local,
            profile: {
              ...local.profile,
              name: local.profile.name || user.displayName || '',
            },
            seeded: false,
            updatedAt: Date.now(),
          };
          setState(initialCloud);
          const nextRev = await savePersonalState(user.uid, initialCloud, remote.personalRevision);
          personalRevisionRef.current = nextRev;
          syncReadyRef.current = true;
          setSyncStatus('synced');
        }

        personalUnsub = subscribePersonalDoc(
          user.uid,
          (snapshot) => {
            if (!active || !syncReadyRef.current) return;
            if (
              snapshot.personalRevision > personalRevisionRef.current &&
              snapshot.personalState
            ) {
              personalRevisionRef.current = snapshot.personalRevision;
              setState((prev) => ({
                ...normalizeIncomingState(snapshot.personalState),
                sharedSpaces: prev.sharedSpaces,
                seeded: false,
              }));
              setSyncStatus('synced');
            }
          },
          () => setSyncStatus('error')
        );

        workspacesUnsub = subscribeUserWorkspaces(
          user.uid,
          (entries) => {
            if (!active) return;
            setState((prev) => {
              const existingMap = new Map(prev.sharedSpaces.map((s) => [s.id, s]));
              const nextSpaces: SharedSpace[] = entries.map((entry) => {
                const existing = existingMap.get(entry.id);
                return {
                  id: entry.id,
                  name: entry.title,
                  description: entry.description,
                  inviteCode: entry.inviteCode || existing?.inviteCode || '',
                  members: existing?.members || [
                    {
                      id: user.uid,
                      name: user.displayName || 'Membre Sōlo',
                      email: user.email || '',
                      role: entry.role,
                    },
                  ],
                  tasks: existing?.tasks || [],
                  notes: existing?.notes || [],
                  history: existing?.history || [],
                  createdAt: entry.createdAt || existing?.createdAt || Date.now(),
                };
              });
              return { ...prev, sharedSpaces: nextSpaces };
            });

            setActiveSharedSpaceId((curr) => {
              if (curr && entries.some((e) => e.id === curr)) return curr;
              return entries[0]?.id ?? null;
            });
          },
          () => {}
        );
      } catch {
        if (active) setSyncStatus('error');
      }
    });

    return () => {
      active = false;
      authUnsub();
      if (personalUnsub) personalUnsub();
      if (workspacesUnsub) workspacesUnsub();
    };
  }, []);

  // Subscribe to the currently selected shared workspace's tasks, notes, members & activity
  useEffect(() => {
    if (!firebaseUser || !activeSharedSpaceId) return;
    if (activeSharedSpaceId.startsWith('sp_')) return; // Skip optimistic temp ID

    const unsub = subscribeWorkspaceDetails(activeSharedSpaceId, {
      onMeta: (meta) => {
        setState((prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === activeSharedSpaceId
              ? {
                  ...sp,
                  name: meta.title ?? sp.name,
                  description: meta.description ?? sp.description,
                  inviteCode: meta.inviteCode ?? sp.inviteCode,
                }
              : sp
          ),
        }));
      },
      onTasks: (tasks) => {
        setState((prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === activeSharedSpaceId ? { ...sp, tasks } : sp
          ),
        }));
      },
      onNotes: (notes) => {
        setState((prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === activeSharedSpaceId ? { ...sp, notes } : sp
          ),
        }));
      },
      onMembers: (members) => {
        setState((prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === activeSharedSpaceId ? { ...sp, members } : sp
          ),
        }));
      },
      onHistory: (history) => {
        setState((prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === activeSharedSpaceId ? { ...sp, history } : sp
          ),
        }));
      },
    });

    return () => unsub();
  }, [firebaseUser, activeSharedSpaceId]);

  const resolveSyncConflict = useCallback(
    async (choice: 'merge' | 'remote' | 'local') => {
      if (!firebaseUser || !syncConflict) return;
      setSyncStatus('syncing');
      try {
        let nextState: SoloState;
        if (choice === 'remote') {
          nextState = { ...syncConflict.remote, seeded: false };
          personalRevisionRef.current = syncConflict.remoteRevision;
          setState(nextState);
          syncReadyRef.current = true;
          setSyncConflict(null);
          setSyncStatus('synced');
          showToast('Données du compte appliquées');
          return;
        }
        if (choice === 'local') {
          nextState = { ...syncConflict.local, seeded: false, updatedAt: Date.now() };
        } else {
          nextState = mergePersonalStates(syncConflict.local, syncConflict.remote);
        }
        const nextRev = await savePersonalState(
          firebaseUser.uid,
          nextState,
          syncConflict.remoteRevision
        );
        personalRevisionRef.current = nextRev;
        setState(nextState);
        syncReadyRef.current = true;
        setSyncConflict(null);
        setSyncStatus('synced');
        showToast(choice === 'merge' ? 'Données fusionnées' : 'Données locales envoyées');
      } catch {
        setSyncStatus('error');
        showToast('Impossible de synchroniser pour le moment');
      }
    },
    [firebaseUser, syncConflict, showToast]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      await signInWithEmail(email, password);
      showToast('Connecté à Sōlo');
    },
    [showToast]
  );

  const register = useCallback(
    async (email: string, password: string, name: string) => {
      await registerWithEmail(email, password, name);
      showToast('Compte Sōlo créé');
    },
    [showToast]
  );

  const resetPassword = useCallback(
    async (email: string) => {
      await sendPasswordReset(email);
      showToast('E-mail de réinitialisation envoyé');
    },
    [showToast]
  );

  const signOut = useCallback(async () => {
    await signOutAccount();
    showToast('Déconnecté');
  }, [showToast]);

  const undo = useCallback(() => {
    if (!undoSnapshot) return;
    setState(undoSnapshot);
    setUndoSnapshot(null);
    showToast('Modification annulée');
  }, [undoSnapshot, showToast]);

  const addTask = useCallback(
    (input: {
      title: string;
      planDate?: string;
      planTime?: string;
      durationMin?: number;
      reminderMin?: number;
      travelMin?: number;
      optional?: boolean;
      importance?: TaskImportance;
      kind?: TaskKind;
      lifeMode?: TaskLifeMode;
      tags?: string[];
      description?: string;
    }) => {
      const now = Date.now();
      const hasTime = Boolean(input.planTime);
      const newTask: SoloTask = {
        id: uid('t'),
        title: input.title.trim(),
        description: input.description ?? '',
        importance: input.importance ?? 2,
        state: 'inprogress',
        kind: input.kind ?? (hasTime ? 'appointment' : 'task'),
        lifeMode:
          input.lifeMode ??
          (state.profile.lifeMode === 'pro' ? 'pro' : 'personal'),
        planDate: input.planDate ?? '',
        planTime: input.planTime ?? '',
        durationMin: input.durationMin ?? 30,
        reminderMin:
          typeof input.reminderMin === 'number'
            ? input.reminderMin
            : hasTime
              ? state.profile.defaultReminderMin
              : -1,
        travelMin: input.travelMin ?? 0,
        optional: Boolean(input.optional),
        repeat: 'none',
        location: '',
        steps: [],
        tags: input.tags ?? [],
        createdAt: now,
        updatedAt: now,
      };
      mutate((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
      return newTask;
    },
    [mutate, state.profile.lifeMode, state.profile.defaultReminderMin]
  );

  const updateTask = useCallback(
    (taskId: string, patch: Partial<SoloTask>) => {
      mutate((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, ...patch, updatedAt: Date.now() } : t
        ),
      }));
    },
    [mutate]
  );

  const toggleTaskDone = useCallback(
    (taskId: string, dayKey?: string) => {
      let becameDone = false;
      mutate(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => {
            if (t.id !== taskId) return t;
            if (t.repeat !== 'none' && dayKey) {
              const currentStatus = t.occurrences?.[dayKey]?.status === 'done';
              becameDone = !currentStatus;
              return {
                ...t,
                occurrences: {
                  ...(t.occurrences || {}),
                  [dayKey]: { status: becameDone ? 'done' : 'open' },
                },
                updatedAt: Date.now(),
              };
            }
            becameDone = t.state !== 'completed';
            return {
              ...t,
              state: becameDone ? 'completed' : 'inprogress',
              completedAt: becameDone ? Date.now() : undefined,
              updatedAt: Date.now(),
            };
          }),
        }),
        undefined,
        true
      );
      if (becameDone) showToast('Tâche terminée', true);
    },
    [mutate, showToast]
  );

  const skipTaskForDay = useCallback(
    (taskId: string, dayKey: string) => {
      mutate(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => {
            if (t.id !== taskId) return t;
            if (t.repeat !== 'none') {
              return {
                ...t,
                occurrences: {
                  ...(t.occurrences || {}),
                  [dayKey]: { status: 'skipped' },
                },
                updatedAt: Date.now(),
              };
            }
            return {
              ...t,
              planDate: addDays(dayKey, 1),
              updatedAt: Date.now(),
            };
          }),
        }),
        'Passée pour aujourd’hui',
        true
      );
    },
    [mutate]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      mutate(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== taskId),
        }),
        'Tâche supprimée',
        true
      );
    },
    [mutate]
  );

  const toggleTaskStep = useCallback(
    (taskId: string, stepId: string) => {
      mutate((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            steps: t.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)),
            updatedAt: Date.now(),
          };
        }),
      }));
    },
    [mutate]
  );

  const addNote = useCallback(
    (initial?: { title?: string; content?: string; tags?: string[]; font?: NoteFont; lifeMode?: TaskLifeMode }) => {
      const now = Date.now();
      const note: SoloNote = {
        id: uid('n'),
        title: initial?.title ?? '',
        content: initial?.content ?? '',
        pinned: false,
        font: initial?.font ?? 'sans',
        tags: initial?.tags ?? [],
        lifeMode: initial?.lifeMode ?? (state.profile.lifeMode === 'pro' ? 'pro' : 'personal'),
        createdAt: now,
        updatedAt: now,
      };
      mutate((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
      return note;
    },
    [mutate, state.profile.lifeMode]
  );

  const updateNote = useCallback(
    (noteId: string, patch: Partial<SoloNote>) => {
      mutate((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === noteId ? { ...n, ...patch, updatedAt: Date.now() } : n
        ),
      }));
    },
    [mutate]
  );

  const deleteNote = useCallback(
    (noteId: string) => {
      mutate(
        (prev) => ({
          ...prev,
          notes: prev.notes.filter((n) => n.id !== noteId),
        }),
        'Note supprimée',
        true
      );
    },
    [mutate]
  );

  const addSharedSpace = useCallback(
    (name: string, description: string) => {
      const now = Date.now();
      const user = firebaseUserRef.current;
      const tempSpace: SharedSpace = {
        id: uid('sp'),
        name: name.trim(),
        description: description.trim(),
        inviteCode: generateInviteCode(),
        members: [
          {
            id: user?.uid || uid('m'),
            name: user?.displayName || state.profile.name || 'Toi',
            email: user?.email || 'local@solo.app',
            role: 'admin',
          },
        ],
        tasks: [],
        notes: [],
        history: [{ id: uid('h'), text: `Espace « ${name.trim()} » créé`, at: now }],
        createdAt: now,
      };
      mutate(
        (prev) => ({ ...prev, sharedSpaces: [tempSpace, ...prev.sharedSpaces] }),
        'Espace créé',
        false,
        { skipCloudPersonal: true }
      );
      if (user) {
        createCloudWorkspace(user, name, description)
          .then((created) => {
            setActiveSharedSpaceId(created.id);
          })
          .catch(() => showToast('Impossible de créer l’espace sur Firebase'));
      }
      return tempSpace;
    },
    [mutate, state.profile.name, showToast]
  );

  const joinSharedSpace = useCallback(
    async (code: string) => {
      const user = firebaseUserRef.current;
      if (!user) {
        throw new Error('Connecte-toi pour rejoindre un espace partagé.');
      }
      const workspaceId = await joinCloudWorkspaceByCode(user, code);
      setActiveSharedSpaceId(workspaceId);
      setPendingInviteCode('');
      if (window.location.search.includes('invite=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      showToast('Espace rejoint');
      return workspaceId;
    },
    [showToast]
  );

  const addSharedTask = useCallback(
    (spaceId: string, title: string) => {
      const user = firebaseUserRef.current;
      const now = Date.now();
      const task: SoloTask = {
        id: uid('st'),
        title: title.trim(),
        description: '',
        importance: 2,
        state: 'inprogress',
        kind: 'task',
        lifeMode: 'personal',
        planDate: toDayKey(),
        planTime: '',
        durationMin: 30,
        reminderMin: -1,
        travelMin: 0,
        optional: false,
        repeat: 'none',
        location: '',
        steps: [],
        tags: [],
        createdAt: now,
        updatedAt: now,
      };
      mutate(
        (prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === spaceId
              ? {
                  ...sp,
                  tasks: [task, ...sp.tasks],
                  history: [
                    { id: uid('h'), text: `Tâche ajoutée : « ${task.title} »`, at: now },
                    ...sp.history.slice(0, 24),
                  ],
                }
              : sp
          ),
        }),
        undefined,
        false,
        { skipCloudPersonal: true }
      );
      if (user && !spaceId.startsWith('sp_')) {
        addCloudSharedTask(user, spaceId, title).catch(() =>
          showToast('Droits insuffisants ou erreur réseau')
        );
      }
    },
    [mutate, showToast]
  );

  const toggleSharedTask = useCallback(
    (spaceId: string, taskId: string) => {
      const user = firebaseUserRef.current;
      const space = stateRef.current.sharedSpaces.find((s) => s.id === spaceId);
      const targetTask = space?.tasks.find((t) => t.id === taskId);
      const now = Date.now();
      mutate(
        (prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) => {
            if (sp.id !== spaceId) return sp;
            let targetTitle = '';
            let done = false;
            const nextTasks = sp.tasks.map((t) => {
              if (t.id !== taskId) return t;
              targetTitle = t.title;
              done = t.state !== 'completed';
              return { ...t, state: done ? 'completed' : 'inprogress', updatedAt: now } as SoloTask;
            });
            return {
              ...sp,
              tasks: nextTasks,
              history: [
                {
                  id: uid('h'),
                  text: done ? `Coché : « ${targetTitle} »` : `Réouvert : « ${targetTitle} »`,
                  at: now,
                },
                ...sp.history.slice(0, 24),
              ],
            };
          }),
        }),
        undefined,
        false,
        { skipCloudPersonal: true }
      );
      if (user && targetTask && !spaceId.startsWith('sp_')) {
        toggleCloudSharedTask(user, spaceId, targetTask).catch(() =>
          showToast('Impossible de modifier cette tâche')
        );
      }
    },
    [mutate, showToast]
  );

  const deleteSharedTask = useCallback(
    (spaceId: string, taskId: string) => {
      const user = firebaseUserRef.current;
      mutate(
        (prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === spaceId ? { ...sp, tasks: sp.tasks.filter((t) => t.id !== taskId) } : sp
          ),
        }),
        undefined,
        false,
        { skipCloudPersonal: true }
      );
      if (user && !spaceId.startsWith('sp_')) {
        deleteCloudSharedTask(spaceId, taskId).catch(() =>
          showToast('Impossible de supprimer cette tâche')
        );
      }
    },
    [mutate, showToast]
  );

  const updateSharedNote = useCallback(
    (spaceId: string, noteId: string, content: string, title?: string) => {
      const user = firebaseUserRef.current;
      const existing = stateRef.current.sharedSpaces
        .find((s) => s.id === spaceId)
        ?.notes.find((n) => n.id === noteId);
      const nextTitle = title ?? existing?.title ?? 'Note partagée';

      mutate(
        (prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === spaceId
              ? {
                  ...sp,
                  notes: sp.notes.map((n) =>
                    n.id === noteId
                      ? { ...n, content, title: nextTitle, updatedAt: Date.now() }
                      : n
                  ),
                }
              : sp
          ),
        }),
        undefined,
        false,
        { skipCloudPersonal: true }
      );

      if (user && !spaceId.startsWith('sp_') && !noteId.startsWith('sn_')) {
        const key = `${spaceId}:${noteId}`;
        if (sharedNoteTimersRef.current[key]) {
          window.clearTimeout(sharedNoteTimersRef.current[key]);
        }
        sharedNoteTimersRef.current[key] = window.setTimeout(() => {
          updateCloudSharedNote(user, spaceId, noteId, nextTitle, content).catch(() =>
            showToast('Impossible d’enregistrer la note partagée')
          );
        }, 700);
      }
    },
    [mutate, showToast]
  );

  const addSharedNote = useCallback(
    (spaceId: string, title: string) => {
      const user = firebaseUserRef.current;
      const now = Date.now();
      const note: SoloNote = {
        id: uid('sn'),
        title: title.trim() || 'Note partagée',
        content: '- [ ] Premier point\n',
        pinned: false,
        font: 'sans',
        tags: [],
        lifeMode: 'personal',
        createdAt: now,
        updatedAt: now,
      };
      mutate(
        (prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === spaceId
              ? {
                  ...sp,
                  notes: [note, ...sp.notes],
                  history: [
                    { id: uid('h'), text: `Note ajoutée : « ${note.title} »`, at: now },
                    ...sp.history.slice(0, 24),
                  ],
                }
              : sp
          ),
        }),
        undefined,
        false,
        { skipCloudPersonal: true }
      );
      if (user && !spaceId.startsWith('sp_')) {
        addCloudSharedNote(user, spaceId, title).catch(() =>
          showToast('Impossible de créer la note partagée')
        );
      }
      return note;
    },
    [mutate, showToast]
  );

  const updateMemberRole = useCallback(
    (spaceId: string, memberId: string, role: SharedRole) => {
      const user = firebaseUserRef.current;
      mutate(
        (prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === spaceId
              ? {
                  ...sp,
                  members: sp.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
                }
              : sp
          ),
        }),
        undefined,
        false,
        { skipCloudPersonal: true }
      );
      if (user && !spaceId.startsWith('sp_')) {
        updateCloudMemberRole(user, spaceId, memberId, role).catch(() =>
          showToast('Seul un admin peut modifier les rôles')
        );
      }
    },
    [mutate, showToast]
  );

  const addSharedMember = useCallback(
    (spaceId: string, name: string, email: string, role: SharedRole) => {
      const now = Date.now();
      mutate(
        (prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === spaceId
              ? {
                  ...sp,
                  members: [
                    ...sp.members,
                    { id: uid('m'), name: name.trim(), email: email.trim(), role },
                  ],
                  history: [
                    { id: uid('h'), text: `${name.trim()} rejoint l’espace (${role})`, at: now },
                    ...sp.history.slice(0, 24),
                  ],
                }
              : sp
          ),
        }),
        'Membre ajouté',
        false,
        { skipCloudPersonal: true }
      );
    },
    [mutate]
  );

  const regenerateInviteCode = useCallback(
    (spaceId: string) => {
      const user = firebaseUserRef.current;
      const space = stateRef.current.sharedSpaces.find((s) => s.id === spaceId);
      if (user && space && !spaceId.startsWith('sp_')) {
        regenerateCloudInviteCode(user, space)
          .then((code) => {
            mutate(
              (prev) => ({
                ...prev,
                sharedSpaces: prev.sharedSpaces.map((sp) =>
                  sp.id === spaceId ? { ...sp, inviteCode: code } : sp
                ),
              }),
              'Nouveau code généré (valable 7 jours)',
              false,
              { skipCloudPersonal: true }
            );
          })
          .catch(() => showToast('Seul un admin peut générer un code d’invitation'));
        return;
      }
      mutate(
        (prev) => ({
          ...prev,
          sharedSpaces: prev.sharedSpaces.map((sp) =>
            sp.id === spaceId ? { ...sp, inviteCode: generateInviteCode() } : sp
          ),
        }),
        'Nouveau code généré',
        false,
        { skipCloudPersonal: true }
      );
    },
    [mutate, showToast]
  );

  const updateProfile = useCallback(
    (patch: Partial<SoloProfile>) => {
      mutate((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
    },
    [mutate]
  );

  const setLifeMode = useCallback(
    (lifeMode: LifeMode) => updateProfile({ lifeMode }),
    [updateProfile]
  );

  const toggleColorMode = useCallback(() => {
    mutate((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        colorMode: prev.profile.colorMode === 'dark' ? 'light' : 'dark',
      },
    }));
  }, [mutate]);

  const clearAllExamples = useCallback(() => {
    mutate(
      (prev) => ({
        ...prev,
        tasks: [],
        notes: [],
        sharedSpaces: [],
        seeded: false,
      }),
      'Espace vidé',
      true
    );
  }, [mutate]);

  const importJson = useCallback(
    (jsonString: string) => {
      const parsed = JSON.parse(jsonString);
      const normalized = normalizeIncomingState(parsed);
      mutate(() => ({ ...normalized, seeded: false }), 'Sauvegarde importée', true);
    },
    [mutate]
  );

  const exportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solo-sauvegarde-${toDayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Sauvegarde exportée');
  }, [state, showToast]);

  return {
    state,
    toast,
    dismissToast: () => setToast(null),
    undo,
    canUndo: Boolean(undoSnapshot),
    showToast,
    firebaseUser,
    syncStatus,
    syncConflict,
    resolveSyncConflict,
    signIn,
    register,
    resetPassword,
    signOut,
    joinSharedSpace,
    activeSharedSpaceId,
    setActiveSharedSpaceId,
    pendingInviteCode,
    addTask,
    updateTask,
    toggleTaskDone,
    skipTaskForDay,
    deleteTask,
    toggleTaskStep,
    addNote,
    updateNote,
    deleteNote,
    addSharedSpace,
    addSharedTask,
    toggleSharedTask,
    deleteSharedTask,
    updateSharedNote,
    addSharedNote,
    updateMemberRole,
    addSharedMember,
    regenerateInviteCode,
    updateProfile,
    setLifeMode,
    toggleColorMode,
    clearAllExamples,
    importJson,
    exportJson,
  };
}
