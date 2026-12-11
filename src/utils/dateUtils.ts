import { SoloTask } from '../types/solo';

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(input: Date | number | string = new Date()): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const d = input instanceof Date ? input : new Date(input);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDays(key: string, delta: number): string {
  const d = fromDayKey(key);
  d.setDate(d.getDate() + delta);
  return toDayKey(d);
}

export function diffDays(a: string, b: string): number {
  const da = fromDayKey(a);
  const db = fromDayKey(b);
  return Math.round((da.getTime() - db.getTime()) / 86400000);
}

export function startOfWeek(key: string): string {
  const d = fromDayKey(key);
  const day = d.getDay(); // 0 = Sun, 1 = Mon
  const offset = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + offset);
  return toDayKey(d);
}

export function getWeekDays(anchorKey: string): string[] {
  const monday = startOfWeek(anchorKey);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function getMonthGrid(year: number, monthIndex: number): { dayKey: string; inMonth: boolean }[] {
  const first = new Date(year, monthIndex, 1, 12, 0, 0);
  const firstDayKey = toDayKey(first);
  const gridStart = startOfWeek(firstDayKey);
  return Array.from({ length: 42 }, (_, i) => {
    const k = addDays(gridStart, i);
    const d = fromDayKey(k);
    return { dayKey: k, inMonth: d.getMonth() === monthIndex };
  });
}

export function formatDayLabel(key: string, todayKey = toDayKey()): string {
  if (!key) return 'À trier';
  const delta = diffDays(key, todayKey);
  if (delta === 0) return 'Aujourd’hui';
  if (delta === 1) return 'Demain';
  if (delta === -1) return 'Hier';
  const d = fromDayKey(key);
  const opts: Intl.DateTimeFormatOptions =
    d.getFullYear() === fromDayKey(todayKey).getFullYear()
      ? { weekday: 'short', day: 'numeric', month: 'short' }
      : { day: 'numeric', month: 'short', year: 'numeric' };
  const formatted = d.toLocaleDateString('fr-FR', opts);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatFullFrenchDate(key: string): string {
  const d = fromDayKey(key);
  const str = d.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function formatMonthYear(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1, 12, 0, 0);
  const str = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return 'À l’instant';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `Il y a ${diffHour} h`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `Il y a ${diffDay} j`;
  return new Date(timestamp).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export function taskOccursOnDay(task: SoloTask, dayKey: string): boolean {
  if (!task.planDate) return false;
  if (task.repeat === 'none') return task.planDate === dayKey;
  if (dayKey < task.planDate) return false;
  const delta = diffDays(dayKey, task.planDate);
  const d = fromDayKey(dayKey);
  const origin = fromDayKey(task.planDate);
  switch (task.repeat) {
    case 'daily':
      return true;
    case 'weekdays':
      return d.getDay() !== 0 && d.getDay() !== 6;
    case 'weekly':
      return delta % 7 === 0;
    case 'monthly':
      return d.getDate() === origin.getDate();
    default:
      return task.planDate === dayKey;
  }
}

export function isTaskDoneOnDay(task: SoloTask, dayKey?: string): boolean {
  if (task.repeat !== 'none' && dayKey) {
    return task.occurrences?.[dayKey]?.status === 'done';
  }
  return task.state === 'completed';
}

export function timeToMinutes(time: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad(h)}:${pad(m)}`;
}
