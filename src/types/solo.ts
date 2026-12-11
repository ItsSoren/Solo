export type LifeMode = 'all' | 'personal' | 'pro';
export type TaskLifeMode = 'personal' | 'pro';
export type TaskKind = 'task' | 'appointment';
export type TaskState = 'inprogress' | 'completed';
export type TaskImportance = 1 | 2 | 3; // 1 = Léger, 2 = Normal, 3 = Prioritaire
export type RepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export type NavSection = 'today' | 'calendar' | 'notes' | 'shared' | 'settings';
export type PaletteId = 'opal' | 'ocean' | 'sage' | 'crimson';
export type ColorMode = 'light' | 'dark';
export type NoteFont = 'sans' | 'serif';

export interface TaskStep {
  id: string;
  title: string;
  done: boolean;
}

export interface SoloTask {
  id: string;
  title: string;
  description: string;
  importance: TaskImportance;
  state: TaskState;
  kind: TaskKind;
  lifeMode: TaskLifeMode;
  /** YYYY-MM-DD — empty string means unscheduled (Inbox / À trier) */
  planDate: string;
  /** HH:mm — empty string means anytime on planDate */
  planTime: string;
  /** Estimated duration in minutes */
  durationMin: number;
  /** Minutes before planTime to trigger reminder (-1 = none, 0 = at time, 10/15/30/60) */
  reminderMin: number;
  /** Optional manual travel time estimate in minutes */
  travelMin: number;
  /** Optional small task that can be skipped without guilt */
  optional: boolean;
  repeat: RepeatRule;
  location: string;
  steps: TaskStep[];
  tags: string[];
  /** For recurring items: tracks completion or skip per YYYY-MM-DD */
  occurrences?: Record<string, { status: 'done' | 'open' | 'skipped' }>;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface SoloNote {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  font: NoteFont;
  tags: string[];
  lifeMode: TaskLifeMode;
  createdAt: number;
  updatedAt: number;
}

export type SharedRole = 'admin' | 'member' | 'viewer';

export interface SharedMember {
  id: string;
  name: string;
  email: string;
  role: SharedRole;
}

export interface SharedSpace {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  members: SharedMember[];
  tasks: SoloTask[];
  notes: SoloNote[];
  history: { id: string; text: string; at: number }[];
  createdAt: number;
}

export interface SoloProfile {
  name: string;
  lifeMode: LifeMode;
  palette: PaletteId;
  colorMode: ColorMode;
  dayStartHour: number;
  dayEndHour: number;
  showCompletedToday: boolean;
  /** Reminder & notification preferences */
  remindersEnabled: boolean;
  privateReminders: boolean;
  reminderSound: boolean;
  defaultReminderMin: number;
}

export interface SoloState {
  version: number;
  profile: SoloProfile;
  tasks: SoloTask[];
  notes: SoloNote[];
  sharedSpaces: SharedSpace[];
  seeded: boolean;
  updatedAt: number;
}
