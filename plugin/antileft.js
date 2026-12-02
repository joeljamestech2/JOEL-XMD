import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'group_settings.json');
const attachedSockets = new WeakSet();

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

function ensureAntiLeftListener(sock) {
  if (attachedSockets.has(sock)) return;
  attachedSockets.add(sock);

  sock.ev.on('group-participants.update', async ({ id, participants, action, author }) => {
    if (action !== 'remove') return;

    const all = loadAllSettings();
    if (!all[id]?.antileft) return;

    try {
      const meta = await sock.groupMetadata(id);
      const botJid = sock.user?.id || '';
      if (!isAdminInGroup(meta.participants, botJid)) return;

      for (const rawP of participants || []) {
        const pJid = typeof rawP === 'string' ? rawP : rawP?.id || '';
        if (!pJid || sameUser(pJid, botJid)) continue;
        // Skip if an admin intentionally kicked them (author differs from participant)
        if (author && !sameUser(author, pJid)) continue;

        const res = await sock.groupParticipantsUpdate(id, [pJid], 'add');
        const status = res?.[0]?.status;
        if (status === '403') {
          await sock.sendMessage(id, {
            text: `@${pJid.split('@')[0]} left the group and privacy settings prevent auto re-adding.`,
            mentions: [pJid]
          });
        } else {
          await sock.sendMessage(id, {
            text: `Anti-Left: re-added @${pJid.split('@')[0]} to *${meta.subject}*.`,
            mentions: [pJid]
          });
        }
      }
    } catch {
      // Ignore transient errors
    }
  });
}

export default {
  command: 'antileft',
  aliases: ['antiquit'],
  category: 'group',
  description: 'Automatically re-add members who leave the group on their own.',
  usage: 'antileft <on|off|status>',

  async execute({ sock, m, from, sender, args, isGroup, isOwner, prefix }) {
    ensureAntiLeftListener(sock);

    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can manage antileft.' }, { quoted: m });
    }

    const all = loadAllSettings();
    const gs = all[from] || {};
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      if (!isAdminInGroup(meta.participants, botJid)) {
        return sock.sendMessage(from, { text: 'Promote the bot to admin first.' }, { quoted: m });
      }
      gs.antileft = true;
      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(from, { text: 'Antileft enabled: voluntary leavers will be re-added.' }, { quoted: m });
    }

    if (action === 'off') {
      gs.antileft = false;
      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(from, { text: 'Antileft disabled.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      { text: `Antileft status: *${gs.antileft ? 'ON' : 'OFF'}*\nUsage: ${prefix}antileft on | off` },
      { quoted: m }
    );
  }
};
