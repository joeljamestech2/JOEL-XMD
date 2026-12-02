import { downloadContentFromMessage } from '@whiskeysockets/baileys';

export default {
  command: 'setstatus',
  aliases: ['poststatus', 'story'],
  category: 'owner',
  description: 'Post a text, image, video, or audio update to WhatsApp Status.',
  usage: 'setstatus <text> (or reply to image/video/audio with optional caption)',

  async execute({ sock, m, from, text, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const caption = text.trim();

    try {
      const contacts = Object.keys(sock.authState?.creds?.me ? {} : {});
      const groupsObj = await sock.groupFetchAllParticipating().catch(() => ({}));
      const statusJids = new Set();
      if (sock.user?.id) {
        statusJids.add(`${sock.user.id.split(':')[0].split('@')[0]}@s.whatsapp.net`);
      }
      for (const g of Object.values(groupsObj || {})) {
        for (const p of g?.participants || []) {
          const jid = p?.phoneNumber || p?.jid || p?.id;
          if (jid && jid.endsWith('@s.whatsapp.net')) statusJids.add(jid);
        }
      }
      for (const c of contacts) statusJids.add(c);
      const statusJidList = Array.from(statusJids);

      if (quoted?.imageMessage || m.message?.imageMessage) {
        const img = quoted?.imageMessage || m.message.imageMessage;
        const stream = await downloadContentFromMessage(img, 'image');
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        await sock.sendMessage(
          'status@broadcast',
          { image: Buffer.concat(chunks), caption: caption || img.caption || '' },
          { statusJidList }
        );
        return sock.sendMessage(from, { text: 'Image posted to WhatsApp Status.' }, { quoted: m });
      }

      if (quoted?.videoMessage || m.message?.videoMessage) {
        const vid = quoted?.videoMessage || m.message.videoMessage;
        const stream = await downloadContentFromMessage(vid, 'video');
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        await sock.sendMessage(
          'status@broadcast',
          { video: Buffer.concat(chunks), caption: caption || vid.caption || '' },
          { statusJidList }
        );
        return sock.sendMessage(from, { text: 'Video posted to WhatsApp Status.' }, { quoted: m });
      }

      if (quoted?.audioMessage) {
        const stream = await downloadContentFromMessage(quoted.audioMessage, 'audio');
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        await sock.sendMessage(
          'status@broadcast',
          { audio: Buffer.concat(chunks), mimetype: 'audio/mpeg', ptt: true },
          { statusJidList }
        );
        return sock.sendMessage(from, { text: 'Audio posted to WhatsApp Status.' }, { quoted: m });
      }

      const statusText = caption || quoted?.conversation || quoted?.extendedTextMessage?.text || '';
      if (!statusText) {
        return sock.sendMessage(
          from,
          { text: `Provide text or reply to image/video/audio.\nUsage: ${prefix}setstatus JOEL-XMD Online!` },
          { quoted: m }
        );
      }

      await sock.sendMessage(
        'status@broadcast',
        { text: statusText },
        { backgroundColor: '#0f172a', font: 1, statusJidList }
      );
      return sock.sendMessage(from, { text: 'Text posted to WhatsApp Status.' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Status upload failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
