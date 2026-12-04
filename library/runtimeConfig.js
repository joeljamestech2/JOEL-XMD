import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');

const BOOL_KEYS = new Set([
  'AUTO_REJECT_CALL',
  'READ_MESSAGE',
  'AUTO_STATUS_SEEN',
  'AUTO_STATUS_VIEW',
  'AUTO_STATUS_REACT',
  'AUTO_STATUS_REPLY',
  'AUTO_REACT',
  'CUSTOM_REACT'
]);

const STRING_KEYS = new Set([
  'PRESENCE',
  'MODE',
  'PREFIX',
  'AUTO_STATUS_REACT_EMOJI',
  'AUTO_STATUS_MSG',
  'CUSTOM_REACT_EMOJIS'
]);

function normalizeKey(rawKey) {
  const k = String(rawKey || '').trim().toUpperCase();
  if (k === 'ANTICALL' || k === 'AUTOREJECTCALL' || k === 'AUTO_REJECT_CALL') return 'AUTO_REJECT_CALL';
  if (k === 'READMESSAGE' || k === 'AUTOREAD' || k === 'READ_MESSAGE') return 'READ_MESSAGE';
  if (k === 'STATUSVIEW' || k === 'AUTOSTATUSVIEW' || k === 'AUTO_STATUS_VIEW') return 'AUTO_STATUS_VIEW';
  if (k === 'STATUSSEEN' || k === 'AUTOSTATUSSEEN' || k === 'AUTO_STATUS_SEEN') return 'AUTO_STATUS_SEEN';
  if (k === 'STATUSREACT' || k === 'AUTOSTATUSREACT' || k === 'AUTO_STATUS_REACT') return 'AUTO_STATUS_REACT';
  if (k === 'STATUSREPLY' || k === 'AUTOSTATUSREPLY' || k === 'AUTO_STATUS_REPLY') return 'AUTO_STATUS_REPLY';
  if (k === 'STATUSMSG' || k === 'AUTOSTATUSMSG' || k === 'AUTO_STATUS_MSG') return 'AUTO_STATUS_MSG';
  if (k === 'AUTOREACT' || k === 'AUTO_REACT') return 'AUTO_REACT';
  if (k === 'CUSTOMREACT' || k === 'CUSTOM_REACT') return 'CUSTOM_REACT';
  if (k === 'CUSTOMREACTEMOJIS' || k === 'CUSTOM_REACT_EMOJIS') return 'CUSTOM_REACT_EMOJIS';
  return k;
}

export function readOwnerSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return {};
    const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeOwnerSettings(data) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2));
}

export function applySavedSettings(config) {
  const saved = readOwnerSettings();
  for (const [key, value] of Object.entries(saved)) {
    if (BOOL_KEYS.has(key) || STRING_KEYS.has(key)) {
      config[key] = value;
    }
  }
  return saved;
}

export function updateConfigSetting(config, rawKey, rawValue) {
  const key = normalizeKey(rawKey);
  if (!BOOL_KEYS.has(key) && !STRING_KEYS.has(key)) {
    return { ok: false, error: `Unknown setting: *${rawKey}*` };
  }

  let parsedValue = rawValue;
  if (BOOL_KEYS.has(key)) {
    const lower = String(rawValue || '').trim().toLowerCase();
    if (['on', 'true', '1', 'yes', 'enable', 'enabled'].includes(lower)) {
      parsedValue = true;
    } else if (['off', 'false', '0', 'no', 'disable', 'disabled'].includes(lower)) {
      parsedValue = false;
    } else {
      return { ok: false, error: `Use *on* or *off* for *${key}*.` };
    }
  } else if (key === 'PRESENCE') {
    const mode = String(rawValue || '').trim().toLowerCase();
    if (!['online', 'typing', 'recording', 'off', 'none'].includes(mode)) {
      return { ok: false, error: 'Presence must be *online*, *typing*, *recording*, or *off*.' };
    }
    parsedValue = mode === 'off' || mode === 'none' ? '' : mode;
  } else if (key === 'MODE') {
    const mode = String(rawValue || '').trim().toLowerCase();
    if (!['public', 'private'].includes(mode)) {
      return { ok: false, error: 'Mode must be *public* or *private*.' };
    }
    parsedValue = mode;
  } else {
    parsedValue = String(rawValue ?? '').trim();
  }

  config[key] = parsedValue;
  if (key === 'AUTO_STATUS_SEEN') config.AUTO_STATUS_VIEW = parsedValue;
  if (key === 'AUTO_STATUS_VIEW') config.AUTO_STATUS_SEEN = parsedValue;

  const saved = readOwnerSettings();
  saved[key] = parsedValue;
  if (key === 'AUTO_STATUS_SEEN') saved.AUTO_STATUS_VIEW = parsedValue;
  if (key === 'AUTO_STATUS_VIEW') saved.AUTO_STATUS_SEEN = parsedValue;
  writeOwnerSettings(saved);

  return { ok: true, key, value: parsedValue };
  }
