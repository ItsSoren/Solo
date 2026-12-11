import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateFirebaseProfile,
} from 'firebase/auth';
import {
  Timestamp,
  Unsubscribe,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  SharedMember,
  SharedRole,
  SharedSpace,
  SoloNote,
  SoloState,
  SoloTask,
} from '../types/solo';
import { auth, db } from './firebase';

export type SyncStatus = 'offline' | 'syncing' | 'synced' | 'conflict' | 'error';

export interface AuthAccountInfo {
  uid: string;
  email: string;
  displayName: string;
}

export interface PersonalLoadResult {
  personalState: unknown | null;
  personalRevision: number;
}

export interface WorkspaceIndexEntry {
  id: string;
  title: string;
  description: string;
  color: string;
  ownerId: string;
  role: SharedRole;
  inviteCode?: string;
  createdAt?: number;
}

export function generateFirestoreInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function toMillis(val: unknown, fallback = Date.now()): number {
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return fallback;
}

export function hasPersonalData(state: Partial<SoloState> | null | undefined): boolean {
  if (!state) return false;
  if (state.seeded) {
    return false;
  }
  return Boolean(
    (state.tasks && state.tasks.length > 0) ||
      (state.notes && state.notes.length > 0) ||
      Boolean(state.profile?.name?.trim())
  );
}

export function mergePersonalStates(local: SoloState, remote: SoloState): SoloState {
  const mergeById = <T extends { id: string; updatedAt?: number; createdAt?: number }>(
    localList: T[],
    remoteList: T[]
  ): T[] => {
    const map = new Map<string, T>();
    for (const item of remoteList) map.set(item.id, item);
    for (const item of localList) {
      const prev = map.get(item.id);
      if (!prev || Number(item.updatedAt || item.createdAt || 0) >= Number(prev.updatedAt || prev.createdAt || 0)) {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  };

  return {
    ...remote,
    profile: {
      ...remote.profile,
      name: local.profile.name || remote.profile.name,
    },
    tasks: mergeById(local.tasks, remote.tasks),
    notes: mergeById(local.notes, remote.notes),
    sharedSpaces: local.sharedSpaces,
    seeded: false,
    updatedAt: Date.now(),
  };
}

export function extractPersonalPayload(state: SoloState) {
  return {
    version: state.version,
    profile: state.profile,
    tasks: state.tasks,
    notes: state.notes,
    seeded: false,
    updatedAt: state.updatedAt || Date.now(),
  };
}

// --- Auth ---

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const cleanName = displayName.trim() || 'Membre Sōlo';
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateFirebaseProfile(cred.user, { displayName: cleanName });
  await setDoc(
    doc(db, 'users', cred.user.uid),
    {
      displayName: cleanName,
      email: cred.user.email || email.trim(),
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
  return cred.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function touchUserDoc(user: User): Promise<void> {
  await setDoc(
    doc(db, 'users', user.uid),
    {
      displayName: user.displayName || 'Membre Sōlo',
      email: user.email || '',
      lastSeenAt: serverTimestamp(),
    },
    { merge: true }
  );
}

// --- Personal Firestore Sync ---

export async function fetchPersonalState(uid: string): Promise<PersonalLoadResult> {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) {
    return { personalState: null, personalRevision: 0 };
  }
  const data = snap.data();
  return {
    personalState: data.personalState ?? null,
    personalRevision: Number(data.personalRevision) || 0,
  };
}

export async function savePersonalState(
  uid: string,
  state: SoloState,
  expectedRevision: number
): Promise<number> {
  const payload = extractPersonalPayload(state);
  const serializedSize = new TextEncoder().encode(JSON.stringify(payload)).length;
  if (serializedSize > 850_000) {
    throw Object.assign(new Error('Sauvegarde cloud trop volumineuse'), { code: 'solo/size-limit' });
  }

  const userRef = doc(db, 'users', uid);
  let nextRevision = expectedRevision + 1;

  await runTransaction(db, async (tx) => {
    const current = await tx.get(userRef);
    const remoteRevision = Number(current.data()?.personalRevision) || 0;
    if (remoteRevision !== expectedRevision) {
      throw Object.assign(new Error('Remote state changed'), { code: 'solo/sync-conflict' });
    }
    nextRevision = remoteRevision + 1;
    tx.set(
      userRef,
      {
        personalState: payload,
        personalRevision: nextRevision,
        personalStateUpdatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  });

  return nextRevision;
}

export function subscribePersonalDoc(
  uid: string,
  onUpdate: (data: PersonalLoadResult) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      onUpdate({
        personalState: data.personalState ?? null,
        personalRevision: Number(data.personalRevision) || 0,
      });
    },
    onError
  );
}

// --- Shared Workspaces ---

export function subscribeUserWorkspaces(
  uid: string,
  onSpaces: (entries: WorkspaceIndexEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'workspaces'),
    orderBy('updatedAt', 'desc'),
    limit(24)
  );
  return onSnapshot(
    q,
    (snap) => {
      const entries: WorkspaceIndexEntry[] = snap.docs.map((d) => {
        const data = d.data();
        const role: SharedRole =
          data.role === 'admin' || data.role === 'viewer' ? data.role : 'member';
        return {
          id: d.id,
          title: String(data.title || 'Espace partagé'),
          description: String(data.description || ''),
          color: String(data.color || 'opal'),
          ownerId: String(data.ownerId || ''),
          role,
          inviteCode: typeof data.inviteCode === 'string' ? data.inviteCode : undefined,
          createdAt: toMillis(data.updatedAt),
        };
      });
      onSpaces(entries);
    },
    onError
  );
}

export function subscribeWorkspaceDetails(
  workspaceId: string,
  callbacks: {
    onMeta?: (meta: { inviteCode?: string; title?: string; description?: string; ownerId?: string }) => void;
    onTasks: (tasks: SoloTask[]) => void;
    onNotes: (notes: SoloNote[]) => void;
    onMembers: (members: SharedMember[]) => void;
    onHistory: (history: { id: string; text: string; at: number }[]) => void;
    onError?: (err: unknown) => void;
  }
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'workspaces', workspaceId),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        callbacks.onMeta?.({
          inviteCode: typeof d.inviteCode === 'string' ? d.inviteCode : undefined,
          title: typeof d.title === 'string' ? d.title : undefined,
          description: typeof d.description === 'string' ? d.description : undefined,
          ownerId: typeof d.ownerId === 'string' ? d.ownerId : undefined,
        });
      },
      callbacks.onError
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'tasks'), orderBy('updatedAt', 'desc'), limit(100)),
      (snap) => {
        const tasks: SoloTask[] = snap.docs.map((d) => {
          const data = d.data();
          const imp = Number(data.priority);
          const importance = imp === 1 || imp === 3 ? imp : 2;
          const updatedAt = toMillis(data.updatedAt);
          const createdAt = toMillis(data.createdAt, updatedAt);
          return {
            id: d.id,
            title: String(data.title || 'Sans titre'),
            description: String(data.description || ''),
            importance,
            state: data.status === 'done' ? 'completed' : 'inprogress',
            kind: 'task',
            lifeMode: 'personal',
            planDate: typeof data.dueDate === 'string' ? data.dueDate : '',
            planTime: '',
            durationMin: 30,
            reminderMin: -1,
            travelMin: 0,
            optional: false,
            repeat: 'none',
            location: '',
            steps: [],
            tags: [],
            createdAt,
            updatedAt,
            completedAt: data.status === 'done' ? updatedAt : undefined,
          };
        });
        callbacks.onTasks(tasks);
      },
      callbacks.onError
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'notes'), orderBy('updatedAt', 'desc'), limit(50)),
      (snap) => {
        const notes: SoloNote[] = snap.docs.map((d) => {
          const data = d.data();
          const updatedAt = toMillis(data.updatedAt);
          const createdAt = toMillis(data.createdAt, updatedAt);
          return {
            id: d.id,
            title: String(data.title || 'Note partagée'),
            content: String(data.content || ''),
            pinned: false,
            font: 'sans',
            tags: [],
            lifeMode: 'personal',
            createdAt,
            updatedAt,
          };
        });
        callbacks.onNotes(notes);
      },
      callbacks.onError
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'members'), orderBy('joinedAt', 'asc'), limit(50)),
      (snap) => {
        const members: SharedMember[] = snap.docs.map((d) => {
          const data = d.data();
          const role: SharedRole =
            data.role === 'admin' || data.role === 'viewer' ? data.role : 'member';
          return {
            id: d.id,
            name: String(data.displayName || 'Membre Sōlo'),
            email: String(data.email || ''),
            role,
          };
        });
        callbacks.onMembers(members);
      },
      callbacks.onError
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'activity'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => {
        const history = snap.docs.map((d) => {
          const data = d.data();
          const author = String(data.authorName || 'Membre');
          const text = String(data.text || 'a mis à jour l’espace');
          return {
            id: d.id,
            text: `${author} ${text}`,
            at: toMillis(data.createdAt),
          };
        });
        callbacks.onHistory(history);
      },
      callbacks.onError
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

async function recordWorkspaceActivity(
  workspaceId: string,
  user: User,
  kind: 'workspace' | 'task-created' | 'task-done' | 'note-saved' | 'member' | 'invite',
  text: string
) {
  try {
    await addDoc(collection(db, 'workspaces', workspaceId, 'activity'), {
      kind,
      text: text.slice(0, 140),
      authorId: user.uid,
      authorName: user.displayName || user.email?.split('@')[0] || 'Membre',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking (e.g., viewer or offline)
  }
}

export async function createCloudWorkspace(
  user: User,
  name: string,
  description: string
): Promise<SharedSpace> {
  const title = name.trim().slice(0, 60) || 'Nouvel espace';
  const desc = description.trim().slice(0, 240);
  const inviteCode = generateFirestoreInviteCode();
  const wsRef = doc(collection(db, 'workspaces'));
  const memberRef = doc(db, 'workspaces', wsRef.id, 'members', user.uid);
  const indexRef = doc(db, 'users', user.uid, 'workspaces', wsRef.id);

  const batch = writeBatch(db);
  batch.set(wsRef, {
    title,
    description: desc,
    color: 'opal',
    ownerId: user.uid,
    memberCount: 1,
    inviteCode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    uid: user.uid,
    role: 'admin',
    displayName: user.displayName || 'Membre Sōlo',
    email: user.email || '',
    joinedAt: serverTimestamp(),
  });
  batch.set(indexRef, {
    workspaceId: wsRef.id,
    title,
    description: desc,
    color: 'opal',
    ownerId: user.uid,
    role: 'admin',
    inviteCode,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  // Create invite document after membership exists so isAdmin() passes in firestore.rules
  await setDoc(doc(db, 'invites', inviteCode), {
    workspaceId: wsRef.id,
    workspaceTitle: title,
    workspaceColor: 'opal',
    role: 'member',
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(new Date(Date.now() + 7 * 86_400_000)),
  });

  await recordWorkspaceActivity(wsRef.id, user, 'workspace', 'a créé l’espace');

  return {
    id: wsRef.id,
    name: title,
    description: desc,
    inviteCode,
    members: [
      {
        id: user.uid,
        name: user.displayName || 'Membre Sōlo',
        email: user.email || '',
        role: 'admin',
      },
    ],
    tasks: [],
    notes: [],
    history: [{ id: `h_${Date.now()}`, text: 'Espace créé', at: Date.now() }],
    createdAt: Date.now(),
  };
}

export async function joinCloudWorkspaceByCode(user: User, rawCode: string): Promise<string> {
  const code = rawCode.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (!code) {
    throw new Error('Code d’invitation invalide.');
  }

  const inviteSnap = await getDoc(doc(db, 'invites', code));
  if (!inviteSnap.exists()) {
    throw new Error('Code d’invitation introuvable ou expiré.');
  }
  const info = inviteSnap.data();
  const expiresAt = info.expiresAt?.toDate?.();
  if (expiresAt && expiresAt < new Date()) {
    throw new Error('Ce code d’invitation a expiré.');
  }

  const workspaceId = String(info.workspaceId);
  const role: SharedRole =
    info.role === 'admin' || info.role === 'viewer' ? info.role : 'member';
  const memberRef = doc(db, 'workspaces', workspaceId, 'members', user.uid);
  const existingMember = await getDoc(memberRef);
  if (existingMember.exists()) {
    return workspaceId;
  }

  const indexRef = doc(db, 'users', user.uid, 'workspaces', workspaceId);
  const batch = writeBatch(db);
  batch.set(memberRef, {
    uid: user.uid,
    role,
    displayName: user.displayName || 'Membre Sōlo',
    email: user.email || '',
    inviteCode: code,
    joinedAt: serverTimestamp(),
  });
  batch.set(indexRef, {
    workspaceId,
    title: String(info.workspaceTitle || 'Espace partagé'),
    description: '',
    color: String(info.workspaceColor || 'opal'),
    role,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  if (!info.workspaceTitle) {
    const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (wsSnap.exists()) {
      await setDoc(
        indexRef,
        {
          title: wsSnap.data().title || 'Espace partagé',
          description: wsSnap.data().description || '',
          color: wsSnap.data().color || 'opal',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  }

  await recordWorkspaceActivity(workspaceId, user, 'member', 'a rejoint l’espace');
  return workspaceId;
}

export async function regenerateCloudInviteCode(
  user: User,
  space: SharedSpace,
  role: SharedRole = 'member'
): Promise<string> {
  const code = generateFirestoreInviteCode();
  await setDoc(doc(db, 'invites', code), {
    workspaceId: space.id,
    workspaceTitle: space.name || 'Espace partagé',
    workspaceColor: 'opal',
    role,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(new Date(Date.now() + 7 * 86_400_000)),
  });
  await updateDoc(doc(db, 'workspaces', space.id), {
    inviteCode: code,
    updatedAt: serverTimestamp(),
  });
  await recordWorkspaceActivity(space.id, user, 'invite', 'a généré un code d’invitation');
  return code;
}

export async function addCloudSharedTask(
  user: User,
  workspaceId: string,
  title: string
): Promise<void> {
  const cleanTitle = title.trim().slice(0, 100);
  if (!cleanTitle) return;
  const authorName = user.displayName || 'Membre Sōlo';
  await addDoc(collection(db, 'workspaces', workspaceId, 'tasks'), {
    title: cleanTitle,
    description: '',
    priority: 2,
    status: 'open',
    createdBy: user.uid,
    createdByName: authorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: user.uid,
    updatedByName: authorName,
  });
  await recordWorkspaceActivity(workspaceId, user, 'task-created', `a ajouté « ${cleanTitle} »`);
}

export async function toggleCloudSharedTask(
  user: User,
  workspaceId: string,
  task: SoloTask
): Promise<void> {
  const nextStatus = task.state === 'completed' ? 'open' : 'done';
  const authorName = user.displayName || 'Membre Sōlo';
  await updateDoc(doc(db, 'workspaces', workspaceId, 'tasks', task.id), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
    updatedBy: user.uid,
    updatedByName: authorName,
  });
  if (nextStatus === 'done') {
    await recordWorkspaceActivity(workspaceId, user, 'task-done', `a terminé « ${task.title} »`);
  }
}

export async function deleteCloudSharedTask(
  workspaceId: string,
  taskId: string
): Promise<void> {
  await deleteDoc(doc(db, 'workspaces', workspaceId, 'tasks', taskId));
}

export async function addCloudSharedNote(
  user: User,
  workspaceId: string,
  title: string
): Promise<void> {
  const cleanTitle = (title.trim() || 'Note partagée').slice(0, 100);
  const authorName = user.displayName || 'Membre Sōlo';
  await addDoc(collection(db, 'workspaces', workspaceId, 'notes'), {
    title: cleanTitle,
    content: '',
    linkUrl: '',
    createdBy: user.uid,
    createdByName: authorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: user.uid,
    updatedByName: authorName,
  });
  await recordWorkspaceActivity(workspaceId, user, 'note-saved', `a créé « ${cleanTitle} »`);
}

export async function updateCloudSharedNote(
  user: User,
  workspaceId: string,
  noteId: string,
  title: string,
  content: string
): Promise<void> {
  const cleanTitle = (title.trim() || 'Note partagée').slice(0, 100);
  const cleanContent = content.slice(0, 12_000);
  const authorName = user.displayName || 'Membre Sōlo';
  await updateDoc(doc(db, 'workspaces', workspaceId, 'notes', noteId), {
    title: cleanTitle,
    content: cleanContent,
    linkUrl: '',
    updatedAt: serverTimestamp(),
    updatedBy: user.uid,
    updatedByName: authorName,
  });
}

export async function updateCloudMemberRole(
  user: User,
  workspaceId: string,
  memberId: string,
  role: SharedRole
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'workspaces', workspaceId, 'members', memberId), { role });
  batch.set(
    doc(db, 'users', memberId, 'workspaces', workspaceId),
    { role, updatedAt: serverTimestamp() },
    { merge: true }
  );
  await batch.commit();
  await recordWorkspaceActivity(workspaceId, user, 'member', 'a modifié un rôle membre');
}
