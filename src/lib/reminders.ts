import { SLOT_LABELS, TIMING_LABELS } from './utils';
import type { MedItem, MedSlot, UserSettings } from '../types';

export const DEFAULT_REMINDER_TIMES = {
  morningMedTime: '08:00',
  afternoonMedTime: '13:30',
  nightMedTime: '21:00',
  bpReminderTime: '08:30',
  waterReminderTimes: ['11:00', '15:00', '19:00'],
};

export type IcsCategory = 'meds' | 'bp' | 'water';

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function parseHHMM(hhmm: string): { hh: number; mm: number } {
  const [hStr, mStr] = hhmm.split(':');
  const hNum = Number(hStr);
  const mNum = Number(mStr);
  const hh = Number.isFinite(hNum) && hNum >= 0 && hNum <= 23 ? Math.floor(hNum) : 8;
  const mm = Number.isFinite(mNum) && mNum >= 0 && mNum <= 59 ? Math.floor(mNum) : 0;
  return { hh, mm };
}

function formatFloatingDate(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}${mo}${day}T${hh}${mm}00`;
}

function formatUtcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

interface IcsEventSpec {
  uid: string;
  summary: string;
  description: string;
  timeHHMM: string;
}

function buildVEvent(spec: IcsEventSpec, baseDate: Date, dtStamp: string): string {
  const { hh, mm } = parseHHMM(spec.timeHHMM);
  const startDate = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    hh,
    mm,
    0
  );
  const endDate = new Date(startDate.getTime() + 15 * 60 * 1000);
  const dtStart = formatFloatingDate(startDate);
  const dtEnd = formatFloatingDate(endDate);
  const lines = [
    'BEGIN:VEVENT',
    `UID:${spec.uid}@pulse.health`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escapeIcsText(spec.summary)}`,
    `DESCRIPTION:${escapeIcsText(spec.description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT0M',
    `DESCRIPTION:${escapeIcsText(spec.summary)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
  return lines.join('\r\n');
}

export function buildPulseIcsContent(
  medItems: MedItem[],
  settings: UserSettings,
  categories: IcsCategory[]
): string {
  const now = new Date();
  const dtStamp = formatUtcStamp(now);
  const events: IcsEventSpec[] = [];

  const morningTime = settings.morningMedTime || DEFAULT_REMINDER_TIMES.morningMedTime;
  const afternoonTime = settings.afternoonMedTime || DEFAULT_REMINDER_TIMES.afternoonMedTime;
  const nightTime = settings.nightMedTime || DEFAULT_REMINDER_TIMES.nightMedTime;
  const bpTime = settings.bpReminderTime || DEFAULT_REMINDER_TIMES.bpReminderTime;
  const waterTimes =
    settings.waterReminderTimes && settings.waterReminderTimes.length > 0
      ? settings.waterReminderTimes
      : DEFAULT_REMINDER_TIMES.waterReminderTimes;

  const slotTimes: Record<MedSlot, string> = {
    morning: morningTime,
    afternoon: afternoonTime,
    night: nightTime,
  };

  if (categories.includes('meds')) {
    const activeMeds = medItems.filter((m) => m.active);
    const slots: MedSlot[] = ['morning', 'afternoon', 'night'];
    let addedSlotEvent = false;

    for (const slot of slots) {
      const slotItems = activeMeds.filter((m) => m.slots.includes(slot));
      if (slotItems.length === 0) continue;
      addedSlotEvent = true;

      const tablets = slotItems.filter((m) => m.category === 'tablet');
      const supps = slotItems.filter((m) => m.category === 'supplement');

      const parts: string[] = [];
      if (tablets.length > 0) parts.push('Tablets');
      if (supps.length > 0) parts.push('Supplements');

      const detailLines = slotItems.map(
        (m) =>
          `• ${m.name} (${m.dosage}) [${m.category === 'supplement' ? 'Supplement' : 'Tablet'} · ${TIMING_LABELS[m.timing]}]`
      );

      events.push({
        uid: `pulse-meds-${slot}`,
        summary: `Pulse: ${SLOT_LABELS[slot]} ${parts.join(' & ')}`,
        description: `Time to take your ${SLOT_LABELS[slot].toLowerCase()} regimen:\n${detailLines.join('\n')}`,
        timeHHMM: slotTimes[slot],
      });
    }

    if (!addedSlotEvent) {
      events.push({
        uid: 'pulse-meds-morning-default',
        summary: 'Pulse: Morning Tablets & Supplements',
        description: 'Check in your morning tablets and supplements in Pulse.',
        timeHHMM: morningTime,
      });
      events.push({
        uid: 'pulse-meds-night-default',
        summary: 'Pulse: Night Tablets & Supplements',
        description: 'Check in your night tablets and supplements in Pulse.',
        timeHHMM: nightTime,
      });
    }
  }

  if (categories.includes('bp')) {
    events.push({
      uid: 'pulse-bp-daily',
      summary: 'Pulse: Blood Pressure Check',
      description: 'Sit quietly for 2 minutes, then log your Systolic, Diastolic, and Pulse in Pulse.',
      timeHHMM: bpTime,
    });
  }

  if (categories.includes('water')) {
    waterTimes.forEach((t, idx) => {
      events.push({
        uid: `pulse-water-${idx + 1}`,
        summary: 'Pulse: Drink Water',
        description: 'Hydration check — drink a glass of water and tap +250ml in Pulse.',
        timeHHMM: t,
      });
    });
  }

  const body = events.map((e) => buildVEvent(e, now, dtStamp)).join('\r\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pulse Health Tracker//Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Pulse Health Reminders',
    body,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadIcsFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function sendBrowserNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: `pulse-${title}`,
        });
        return true;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(title, { body, icon: '/icon-192.png' });
    return true;
  } catch {
    return false;
  }
}

export function getCurrentHHMM(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
