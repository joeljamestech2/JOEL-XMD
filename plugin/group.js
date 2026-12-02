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
  command: 'group',
  aliases: ['gc', 'groupset'],
  category: 'group',
  description: 'Open or close group messaging and settings lock.',
  usage: 'group <open|close|lock|unlock>',

  async execute({ sock, m, from, sender, args, isGroup, isOwner, prefix }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can change group settings.' }, { quoted: m });
    }
    if (!isAdminInGroup(meta.participants, botJid)) {
      return sock.sendMessage(from, { text: 'Bot must be a group admin.' }, { quoted: m });
    }

    const action = (args[0] || '').toLowerCase();
    if (action === 'open' || action === 'unmute') {
      await sock.groupSettingUpdate(from, 'not_announcement');
      return sock.sendMessage(from, { text: 'Group opened: all members can now send messages.' }, { quoted: m });
    }
    if (action === 'close' || action === 'mute') {
      await sock.groupSettingUpdate(from, 'announcement');
      return sock.sendMessage(from, { text: 'Group closed: only admins can send messages.' }, { quoted: m });
    }
    if (action === 'lock') {
      await sock.groupSettingUpdate(from, 'locked');
      return sock.sendMessage(from, { text: 'Group settings locked: only admins can edit group info.' }, { quoted: m });
    }
    if (action === 'unlock') {
      await sock.groupSettingUpdate(from, 'unlocked');
      return sock.sendMessage(from, { text: 'Group settings unlocked: all members can edit group info.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      { text: `Usage: ${prefix}group open | close | lock | unlock` },
      { quoted: m }
    );
  }
};
