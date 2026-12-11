import { SoloTask } from '../types/solo';
import { addDays, isTaskDoneOnDay, taskOccursOnDay, toDayKey } from './dateUtils';

export interface ActiveReminderAlert {
  id: string;
  taskId: string;
  title: string;
  timeLabel: string;
  travelMin: number;
  location: string;
  fireKey: string;
}

/** Gentle two-tone Opal chime via Web Audio API (no external audio assets needed) */
export function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25]; // C5 -> E5 soft interval
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.45);
    });
  } catch {
    // Audio blocked by browser autoplay policy — fail silently
  }
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      tag: `solo-reminder-${Date.now()}`,
      silent: false,
    });
  } catch {
    // Ignore if blocked in sandboxed iframe
  }
}

export function getGoogleMapsDirectionsUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address.trim())}`;
}

/**
 * Finds due reminders right now for today's scheduled tasks.
 */
export function findDueReminders(
  tasks: SoloTask[],
  firedKeys: Set<string>,
  now = new Date()
): ActiveReminderAlert[] {
  const todayKey = toDayKey(now);
  const nowMs = now.getTime();
  const due: ActiveReminderAlert[] = [];

  for (const task of tasks) {
    if (!task.planTime || task.reminderMin < 0) continue;
    if (!taskOccursOnDay(task, todayKey)) continue;
    if (isTaskDoneOnDay(task, todayKey)) continue;
    if (task.occurrences?.[todayKey]?.status === 'skipped') continue;

    const [hh, mm] = task.planTime.split(':').map(Number);
    const eventTime = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hh || 0,
      mm || 0,
      0
    ).getTime();

    const totalLeadMin = (task.reminderMin || 0) + (task.travelMin || 0);
    const triggerMs = eventTime - totalLeadMin * 60_000;
    const fireKey = `${task.id}_${todayKey}_${task.planTime}_${totalLeadMin}`;

    // Trigger within a 15-minute window after triggerMs (and before event ends)
    if (nowMs >= triggerMs && nowMs <= eventTime + 10 * 60_000 && !firedKeys.has(fireKey)) {
      due.push({
        id: fireKey,
        taskId: task.id,
        title: task.title,
        timeLabel: task.planTime,
        travelMin: task.travelMin || 0,
        location: task.location || '',
        fireKey,
      });
    }
  }

  return due;
}

function formatIcsDateTime(dayKey: string, time: string): string {
  const [y, m, d] = dayKey.split('-');
  const [hh, mm] = (time || '09:00').split(':');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

/**
 * Exports scheduled Sōlo events for the next 12 months as a standard .ics calendar file
 * so native iOS/Android/macOS Calendar alarms fire even when the app is closed.
 */
export function exportTasksToIcs(tasks: SoloTask[]) {
  const todayKey = toDayKey();
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Solo//Agenda Personnel//FR',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Sōlo',
  ];

  const horizonDays = 365;
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';

  for (const task of tasks) {
    if (!task.planDate || task.state === 'completed') continue;

    // For non-recurring tasks, emit once if within next 12 months (or recent 7 days)
    if (task.repeat === 'none') {
      const startDay = task.planDate;
      const startTime = task.planTime || '09:00';
      const [sh, sm] = startTime.split(':').map(Number);
      const endMin = (sh || 9) * 60 + (sm || 0) + (task.durationMin || 30);
      const endH = String(Math.min(23, Math.floor(endMin / 60))).padStart(2, '0');
      const endM = String(endMin % 60).padStart(2, '0');

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${task.id}@solo.app`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART:${formatIcsDateTime(startDay, startTime)}`);
      lines.push(`DTEND:${formatIcsDateTime(startDay, `${endH}:${endM}`)}`);
      lines.push(`SUMMARY:${escapeIcsText(task.title)}`);
      if (task.description) lines.push(`DESCRIPTION:${escapeIcsText(task.description)}`);
      if (task.location) lines.push(`LOCATION:${escapeIcsText(task.location)}`);
      if (task.reminderMin >= 0) {
        const triggerMin = (task.reminderMin || 0) + (task.travelMin || 0);
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push(`DESCRIPTION:${escapeIcsText(task.title)}`);
        lines.push(`TRIGGER:-PT${Math.max(1, triggerMin)}M`);
        lines.push('END:VALARM');
      }
      lines.push('END:VEVENT');
    } else {
      // Recurring tasks: emit with RRULE
      const startDay = task.planDate < todayKey ? todayKey : task.planDate;
      const startTime = task.planTime || '09:00';
      const [sh, sm] = startTime.split(':').map(Number);
      const endMin = (sh || 9) * 60 + (sm || 0) + (task.durationMin || 30);
      const endH = String(Math.min(23, Math.floor(endMin / 60))).padStart(2, '0');
      const endM = String(endMin % 60).padStart(2, '0');
      const untilDay = addDays(todayKey, horizonDays).replace(/-/g, '') + 'T235959Z';

      const rrule =
        task.repeat === 'daily'
          ? `FREQ=DAILY;UNTIL=${untilDay}`
          : task.repeat === 'weekdays'
            ? `FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=${untilDay}`
            : task.repeat === 'weekly'
              ? `FREQ=WEEKLY;UNTIL=${untilDay}`
              : `FREQ=MONTHLY;UNTIL=${untilDay}`;

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${task.id}@solo.app`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART:${formatIcsDateTime(startDay, startTime)}`);
      lines.push(`DTEND:${formatIcsDateTime(startDay, `${endH}:${endM}`)}`);
      lines.push(`RRULE:${rrule}`);
      lines.push(`SUMMARY:${escapeIcsText(task.title)}`);
      if (task.location) lines.push(`LOCATION:${escapeIcsText(task.location)}`);
      if (task.reminderMin >= 0) {
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push(`DESCRIPTION:${escapeIcsText(task.title)}`);
        lines.push(`TRIGGER:-PT${Math.max(1, task.reminderMin + (task.travelMin || 0))}M`);
        lines.push('END:VALARM');
      }
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `solo-agenda-${todayKey}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
