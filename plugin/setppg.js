import { downloadContentFromMessage } from '@whiskeysockets/baileys';

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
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
  command: 'setppg',
  aliases: ['setgcpp', 'setgrouppp'],
  category: 'group',
  description: 'Change the group profile picture from a replied or attached image.',
  usage: 'setppg (reply to or send an image)',

  async execute({ sock, m, from, sender, isGroup, isOwner, prefix }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can change the group photo.' }, { quoted: m });
    }
    if (!isAdminInGroup(meta.participants, botJid)) {
      return sock.sendMessage(from, { text: 'Bot must be a group admin to update the group photo.' }, { quoted: m });
    }

    const quotedImage = m.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;
    const imageMsg = m.message?.imageMessage || quotedImage;
    if (!imageMsg) {
      return sock.sendMessage(
        from,
        { text: `Reply to an image or send an image with ${prefix}setppg` },
        { quoted: m }
      );
    }

    const stream = await downloadContentFromMessage(imageMsg, 'image');
    const buffer = await streamToBuffer(stream);
    await sock.updateProfilePicture(from, buffer);

    return sock.sendMessage(from, { text: 'Group profile picture updated.' }, { quoted: m });
  }
};
