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

function ensureWelcomeListener(sock) {
  if (attachedSockets.has(sock)) return;
  attachedSockets.add(sock);

  sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
    const all = loadAllSettings();
    const gs = all[id];
    if (!gs?.welcome) return;
    if (action !== 'add' && action !== 'remove') return;

    try {
      const meta = await sock.groupMetadata(id);
      for (const rawP of participants || []) {
        const pJid = typeof rawP === 'string' ? rawP : rawP?.id || '';
        if (!pJid) continue;
        const tag = `@${pJid.split(':')[0].split('@')[0]}`;

        if (action === 'add') {
          const template =
            gs.welcomeText ||
            `Welcome ${tag} to *${meta.subject}*!\nMembers: ${meta.participants.length}`;
          const text = template
            .replace(/\{user\}/gi, tag)
            .replace(/\{group\}/gi, meta.subject)
            .replace(/\{count\}/gi, String(meta.participants.length));
          await sock.sendMessage(id, { text, mentions: [pJid] });
        } else if (action === 'remove') {
          const template =
            gs.goodbyeText || `Goodbye ${tag} from *${meta.subject}*.`;
          const text = template
            .replace(/\{user\}/gi, tag)
            .replace(/\{group\}/gi, meta.subject);
          await sock.sendMessage(id, { text, mentions: [pJid] });
        }
      }
    } catch {
      // Ignore transient group metadata errors
    }
  });
}

export default {
  command: 'welcome',
  aliases: ['setwelcome', 'goodbye'],
  category: 'group',
  description: 'Enable, disable, or customize welcome and goodbye messages in the group.',
  usage: 'welcome <on|off|set <message>|status>',

  async execute({ sock, m, from, sender, args, isGroup, isOwner, prefix }) {
    ensureWelcomeListener(sock);

    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const altJid = m.key.participantAlt || '';
    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can configure welcome messages.' }, { quoted: m });
    }

    const all = loadAllSettings();
    const gs = all[from] || {};
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'on') {
      gs.welcome = true;
      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(from, { text: 'Welcome & goodbye messages enabled.' }, { quoted: m });
    }

    if (sub === 'off') {
      gs.welcome = false;
      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(from, { text: 'Welcome & goodbye messages disabled.' }, { quoted: m });
    }

    if (sub === 'set') {
      const custom = args.slice(1).join(' ').trim();
      if (!custom) {
        return sock.sendMessage(
          from,
          { text: `Provide a custom message.\nPlaceholders: {user}, {group}, {count}\nExample: ${prefix}welcome set Hello {user}, welcome to {group}!` },
          { quoted: m, rawFont: true }
        );
      }
      gs.welcome = true;
      gs.welcomeText = custom;
      all[from] = gs;
      saveAllSettings(all);
      return sock.sendMessage(from, { text: `Custom welcome message saved and enabled.` }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      {
        text: [
          '*Welcome Settings*',
          `Status: ${gs.welcome ? 'ON' : 'OFF'}`,
          `Custom Text: ${gs.welcomeText || 'Default'}`,
          '',
          `Usage: ${prefix}welcome on | off | set <text>`
        ].join('\n')
      },
      { quoted: m, rawFont: true }
    );
  }
};
