import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'group_settings.json');
const attachedSockets = new WeakSet();
const LINK_REGEX = /(https?:\/\/\S+|chat\.whatsapp\.com\/\S+|wa\.me\/\S+)/i;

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

function ensureAntiLinkListener(sock, config) {
  if (attachedSockets.has(sock)) return;
  attachedSockets.add(sock);

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages?.[0];
    if (!msg || !msg.message || msg.key.fromMe) return;

    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid.endsWith('@g.us')) return;

    const all = loadAllSettings();
    const mode = all[remoteJid]?.antilink;
    if (!mode || mode === 'off') return;

    const body =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      msg.message.imageMessage?.caption ||
      msg.message.videoMessage?.caption ||
      '';

    if (!LINK_REGEX.test(body)) return;

    const senderJid = msg.key.participant || '';
    const altJid = msg.key.participantAlt || '';
    const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
    const senderDigits = senderJid.split(':')[0].split('@')[0];
    if (ownerDigits && senderDigits === ownerDigits) return;

    try {
      const meta = await sock.groupMetadata(remoteJid);
      const botJid = sock.user?.id || '';
      if (isAdminInGroup(meta.participants, senderJid, altJid)) return;
      if (!isAdminInGroup(meta.participants, botJid)) return;

      await sock.sendMessage(remoteJid, { delete: msg.key });

      if (mode === 'kick') {
        await sock.groupParticipantsUpdate(remoteJid, [senderJid], 'remove');
        await sock.sendMessage(remoteJid, {
          text: `Removed @${senderDigits} for sending a prohibited link.`,
          mentions: [senderJid]
        });
      } else {
        await sock.sendMessage(remoteJid, {
          text: `@${senderDigits}, links are not allowed in this group.`,
          mentions: [senderJid]
        });
      }
    } catch {
      // Ignore permission or network errors
    }
  });
}

export default {
  command: 'antilink',
  aliases: ['nolink'],
  category: 'group',
  description: 'Delete links sent by non-admins or kick link senders.',
  usage: 'antilink <on|delete|kick|off|status>',

  async execute({ sock, m, from, sender, args, isGroup, isOwner, config, prefix }) {
    ensureAntiLinkListener(sock, config);

    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can manage antilink.' }, { quoted: m });
    }

    const all = loadAllSettings();
    const gs = all[from] || {};
    const action = (args[0] || '').toLowerCase();

    if (action === 'on' || action === 'delete') {
      if (!isAdminInGroup(meta.participants, botJid)) {
        return sock.sendMessage(from, { text: 'Promote the bot to admin first so it can delete links.' }, { quoted: m });
      }
      gs.antilink = 'delete';
      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(from, { text: 'Antilink enabled (mode: delete).' }, { quoted: m });
    }

    if (action === 'kick') {
      if (!isAdminInGroup(meta.participants, botJid)) {
        return sock.sendMessage(from, { text: 'Promote the bot to admin first.' }, { quoted: m });
      }
      gs.antilink = 'kick';
      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(from, { text: 'Antilink enabled (mode: delete + kick).' }, { quoted: m });
    }

    if (action === 'off') {
      gs.antilink = 'off';
      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(from, { text: 'Antilink disabled.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      {
        text: `Antilink status: *${(gs.antilink || 'off').toUpperCase()}*\nUsage: ${prefix}antilink delete | kick | off`
      },
      { quoted: m }
    );
  }
};
