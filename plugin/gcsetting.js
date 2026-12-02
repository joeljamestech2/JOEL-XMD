import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'group_settings.json');

function loadAllSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return {};
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveAllSettings(data) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function sameUser(a, b) {
  if (!a || !b) return false;
  const da = a.split(':')[0].split('@')[0];
  const db = b.split(':')[0].split('@')[0];
  return a === b || (da && db && da === db);
}

function isAdminInGroup(participants, jid, alt = '') {
  const p = (participants || []).find(
    (item) =>
      sameUser(item.id, jid) ||
      sameUser(item.jid, jid) ||
      sameUser(item.phoneNumber, jid) ||
      (alt && (sameUser(item.id, alt) || sameUser(item.phoneNumber, alt)))
  );
  return Boolean(p && (p.admin === 'admin' || p.admin === 'superadmin'));
}

export default {
  command: 'gcsetting',
  aliases: ['gcsettings', 'groupsettings'],
  category: 'group',
  description: 'View or toggle all group protection and chat settings in one place.',
  usage: 'gcsetting [welcome|antilink|antisticker|antibot|antileft] [on|off]',

  async execute({ sock, m, from, sender, args, isGroup, isOwner, prefix }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const altJid = m.key.participantAlt || '';
    const all = loadAllSettings();
    const gs = all[from] || {};

    const key = (args[0] || '').toLowerCase();
    const val = (args[1] || '').toLowerCase();

    if (key) {
      if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
        return sock.sendMessage(from, { text: 'Only group admins can update group settings.' }, { quoted: m });
      }

      if (!['welcome', 'antilink', 'antisticker', 'antibot', 'antileft'].includes(key)) {
        return sock.sendMessage(
          from,
          { text: `Unknown setting "${key}".\nValid keys: welcome, antilink, antisticker, antibot, antileft` },
          { quoted: m }
        );
      }

      if (!['on', 'off', 'delete', 'kick'].includes(val)) {
        return sock.sendMessage(
          from,
          { text: `Specify a value: ${prefix}gcsetting ${key} on | off` },
          { quoted: m }
        );
      }

      if (key === 'antilink' || key === 'antisticker') {
        gs[key] = val === 'on' ? 'delete' : val;
      } else {
        gs[key] = val === 'on';
      }

      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(
        from,
        { text: `Updated *${key}* to *${String(gs[key]).toUpperCase()}*.` },
        { quoted: m }
      );
    }

    const lines = [
      `*Group Settings — ${meta.subject}*`,
      '',
      `Chat Access: ${meta.announce ? 'Closed (Admins Only)' : 'Open (All Members)'}`,
      `Group Info Lock: ${meta.restrict ? 'Locked (Admins Only)' : 'Unlocked'}`,
      `Welcome Messages: ${gs.welcome ? 'ON' : 'OFF'}`,
      `Antilink: ${(gs.antilink || 'off').toUpperCase()}`,
      `Antisticker: ${(gs.antisticker || 'off').toUpperCase()}`,
      `Antibot: ${gs.antibot ? 'ON' : 'OFF'}`,
      `Antileft: ${gs.antileft ? 'ON' : 'OFF'}`,
      '',
      `Toggle: ${prefix}gcsetting <setting> on | off`
    ];

    return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
  }
};
