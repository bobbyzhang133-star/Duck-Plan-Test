import { HttpError } from "./http.js";

const WALL_TIME = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
export const EXTRA_ALERT_LIMIT = 4;
export const validExtraAlertId = id => typeof id === "string" && id !== "primary" && /^[a-zA-Z0-9_-]{1,64}$/.test(id);

function invalid() { throw new HttpError(400, "Work alert settings aren't valid."); }
function keys(value, allowed) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some(key => !allowed.includes(key)) || allowed.some(key => !Object.hasOwn(value, key))) invalid();
}
function wallTime(value) {
  if (value === null) return null;
  if (typeof value !== "string" || !WALL_TIME.test(value)) invalid();
  const day = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (!Number(value.slice(0, 4)) || !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== value.slice(0, 10)) invalid();
  return value;
}

// Preferences only: resolving future instants and DST belongs to the device scheduler.
export function cleanWorkAlerts(value) {
  if (value === null) return null;
  if (typeof value === "string") {
    if (value.length > 2048) invalid();
    try { value = JSON.parse(value); } catch { invalid(); }
  }
  keys(value, ["version", "timeZone", "alarm", "notification"]);
  if (value.version !== 1 || typeof value.timeZone !== "string" || value.timeZone.length > 100) invalid();
  try { new Intl.DateTimeFormat("en", { timeZone: value.timeZone }).format(0); } catch { invalid(); }
  keys(value.alarm, ["enabled", "mode", "at", "sound", "snoozeMinutes"]);
  keys(value.notification, ["enabled", "mode", "at"]);
  const { alarm, notification } = value;
  if (typeof alarm.enabled !== "boolean" || !["work", "manual"].includes(alarm.mode) || !["system", "gentle", "bright"].includes(alarm.sound) || ![0, 5, 10, 15].includes(alarm.snoozeMinutes)) invalid();
  if (typeof notification.enabled !== "boolean" || !["alarm", "manual"].includes(notification.mode)) invalid();
  const alarmAt = wallTime(alarm.at), notificationAt = wallTime(notification.at);
  if ((alarm.mode === "work" && alarmAt !== null) || (alarm.mode === "manual" && alarm.enabled && alarmAt === null)) invalid();
  if ((notification.mode === "alarm" && notificationAt !== null) || (notification.mode === "manual" && notification.enabled && notificationAt === null)) invalid();
  return { version: 1, timeZone: value.timeZone,
    alarm: { enabled: alarm.enabled, mode: alarm.mode, at: alarmAt, sound: alarm.sound, snoozeMinutes: alarm.snoozeMinutes },
    notification: { enabled: notification.enabled, mode: notification.mode, at: notificationAt } };
}

export function cleanAdditionalWorkAlerts(value) {
  if (value === null) return null;
  if (typeof value === "string") {
    if (value.length > 2048) invalid();
    try { value = JSON.parse(value); } catch { invalid(); }
  }
  const channels = ["alarm", "notification"];
  keys(value, channels);
  const result = {};
  for (const channel of channels) {
    const entries = value[channel], ids = new Set();
    if (!Array.isArray(entries) || entries.length > EXTRA_ALERT_LIMIT) invalid();
    result[channel] = entries.map(entry => {
      keys(entry, channel === "alarm" ? ["id", "at", "sound", "snoozeMinutes"] : ["id", "at"]);
      if (!validExtraAlertId(entry.id) || ids.has(entry.id) || wallTime(entry.at) === null) invalid();
      ids.add(entry.id);
      const next = { id: entry.id, at: entry.at };
      if (channel === "alarm") {
        if (!["system", "gentle", "bright"].includes(entry.sound) || ![0, 5, 10, 15].includes(entry.snoozeMinutes)) invalid();
        Object.assign(next, { sound: entry.sound, snoozeMinutes: entry.snoozeMinutes });
      }
      return next;
    });
  }
  return result.alarm.length || result.notification.length ? result : null;
}
