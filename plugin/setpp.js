import { downloadContentFromMessage } from '@whiskeysockets/baileys';

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export default {
  command: 'setpp',
  aliases: ['setdp', 'setprofilepic'],
  category: 'owner',
  description: 'Update the bot profile picture from an attached or replied image.',
  usage: 'setpp (reply to an image or send with caption)',

  async execute({ sock, m, from, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const quotedImage =
      m.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;
    const directImage = m.message?.imageMessage;
    const imageMsg = directImage || quotedImage;

    if (!imageMsg) {
      return sock.sendMessage(
        from,
        { text: `Reply to an image or send an image with ${prefix}setpp` },
        { quoted: m }
      );
    }

    const stream = await downloadContentFromMessage(imageMsg, 'image');
    const buffer = await streamToBuffer(stream);
    const botJid = `${(sock.user?.id || '').split(':')[0].split('@')[0]}@s.whatsapp.net`;

    await sock.updateProfilePicture(botJid, buffer);
    return sock.sendMessage(
      from,
      { text: 'Bot profile picture updated successfully.' },
      { quoted: m }
    );
  }
};
