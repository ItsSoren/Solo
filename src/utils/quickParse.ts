import { TaskImportance, TaskKind, TaskLifeMode } from '../types/solo';
import { addDays, fromDayKey, toDayKey } from './dateUtils';

export interface ParsedQuickInput {
  title: string;
  planDate: string;
  planTime: string;
  durationMin: number;
  importance: TaskImportance;
  kind: TaskKind;
  lifeMode?: TaskLifeMode;
  tags: string[];
}

const WEEKDAY_MAP: Record<string, number> = {
  dimanche: 0,
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
};

function nextWeekdayKey(targetDow: number, todayKey: string): string {
  const todayDow = fromDayKey(todayKey).getDay();
  let delta = (targetDow - todayDow + 7) % 7;
  if (delta === 0) delta = 7;
  return addDays(todayKey, delta);
}

/**
 * Lightweight French natural-language parser for zero-friction capture.
 * Examples:
 *  - "Appeler le dentiste demain 14h30 !"
 *  - "Réviser maths jeudi 18h 1h #cours @pro"
 *  - "Acheter du pain"
 */
export function parseQuickCapture(
  raw: string,
  defaults: { defaultDate?: string; defaultLifeMode?: TaskLifeMode } = {}
): ParsedQuickInput {
  const todayKey = toDayKey();
  let text = raw.trim();
  let planDate = defaults.defaultDate ?? '';
  let planTime = '';
  let durationMin = 30;
  let importance: TaskImportance = 2;
  let lifeMode: TaskLifeMode | undefined = defaults.defaultLifeMode;
  const tags: string[] = [];

  // 1. Extract #tags
  text = text.replace(/(?:^|\s)#([\p{L}\p{N}_-]{1,24})/gu, (_, tag: string) => {
    const clean = tag.toLowerCase();
    if (!tags.includes(clean)) tags.push(clean);
    return ' ';
  });

  // 2. Extract @pro / @perso
  text = text.replace(/(?:^|\s)@(pro|perso)\b/gi, (_, mode: string) => {
    lifeMode = mode.toLowerCase() === 'pro' ? 'pro' : 'personal';
    return ' ';
  });

  // 3. Extract priority markers (! / !! / urgent)
  if (/(?:^|\s)(!{1,3}|urgent|prioritaire)(?=\s|$)/i.test(text)) {
    importance = 3;
    text = text.replace(/(?:^|\s)(!{1,3}|urgent|prioritaire)(?=\s|$)/gi, ' ');
  } else if (/(?:^|\s)~(?=\s|$)/.test(text)) {
    importance = 1;
    text = text.replace(/(?:^|\s)~(?=\s|$)/g, ' ');
  }

  // 4. Extract explicit relative dates in French
  if (/\b(aujourd['’]hui|auj)\b/i.test(text)) {
    planDate = todayKey;
    text = text.replace(/\b(aujourd['’]hui|auj)\b/gi, ' ');
  } else if (/\bapr[èe]s[- ]demain\b/i.test(text)) {
    planDate = addDays(todayKey, 2);
    text = text.replace(/\bapr[èe]s[- ]demain\b/gi, ' ');
  } else if (/\bdemain\b/i.test(text)) {
    planDate = addDays(todayKey, 1);
    text = text.replace(/\bdemain\b/gi, ' ');
  } else {
    const dowRegex = /\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/i;
    const dowMatch = text.match(dowRegex);
    if (dowMatch) {
      const target = WEEKDAY_MAP[dowMatch[1].toLowerCase()];
      planDate = nextWeekdayKey(target, todayKey);
      text = text.replace(dowRegex, ' ');
    }
  }

  // 5. Extract time (e.g. "à 14h30", "14h", "09:15", "9h00")
  const timeRegex = /(?:^|\s)(?:[àa]\s+)?([01]?\d|2[0-3])(?:h|:)([0-5]\d)?\b/i;
  const timeMatch = text.match(timeRegex);
  if (timeMatch) {
    const h = Number(timeMatch[1]);
    const m = timeMatch[2] ? Number(timeMatch[2]) : 0;
    // Avoid mistaking duration like "1h" or "2h" when preceded by "pendant" or if clearly a small duration after another time
    const matchedStr = timeMatch[0].trim();
    const isLikelyDurationOnly = /^[1-3]h$/i.test(matchedStr) && /\bpendant\s*$/i.test(text.slice(0, timeMatch.index));
    if (!isLikelyDurationOnly) {
      planTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      if (!planDate) planDate = todayKey;
      text = text.replace(timeRegex, ' ');
    }
  }

  // 6. Extract duration (e.g. "45m", "30min", "1h30", "2h")
  const durRegex = /(?:^|\s)(?:pendant\s+)?(?:(\d)\s*h(?:(\d{2}))?|(\d{1,3})\s*(?:min|mn|m))\b/i;
  const durMatch = text.match(durRegex);
  if (durMatch) {
    if (durMatch[1]) {
      durationMin = Number(durMatch[1]) * 60 + (durMatch[2] ? Number(durMatch[2]) : 0);
    } else if (durMatch[3]) {
      durationMin = Math.max(15, Math.min(240, Number(durMatch[3])));
    }
    text = text.replace(durRegex, ' ');
  }

  const cleanedTitle = text.replace(/\s{2,}/g, ' ').trim();
  const kind: TaskKind = planTime ? 'appointment' : 'task';

  return {
    title: cleanedTitle || raw.trim(),
    planDate,
    planTime,
    durationMin,
    importance,
    kind,
    lifeMode,
    tags,
  };
}
