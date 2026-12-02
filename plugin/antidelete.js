import fs from 'fs';
import path from 'path';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const LISTENER_KEY = Symbol.for('joelxmd.antidelete.attached');
const MESSAGE_CACHE = new Map();

function loadSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return {};
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveSettings(data) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function cacheMessage(msg) {
  if (!msg?.key?.id || !msg.message || msg.message.protocolMessage) return;
  if (MESSAGE_CACHE.size >= 500) {
    const firstKey = MESSAGE_CACHE.keys().next().value;
    MESSAGE_CACHE.delete(firstKey);
  }
  MESSAGE_CACHE.set(msg.key.id, msg);
}

async function recoverDeleted(sock, config, targetMode, deletedKey) {
  const original = MESSAGE_CACHE.get(deletedKey.id);
  if (!original || !original.message) return;

  const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
  const botDigits = (sock.user?.id || '').split(':')[0].split('@')[0];
  const ownerJid = ownerDigits ? `${ownerDigits}@s.whatsapp.net` : botDigits ? `${botDigits}@s.whatsapp.net` : original.key.remoteJid;
  const dest = targetMode === 'chat' ? original.key.remoteJid : ownerJid;

  const senderJid = original.key.participant || original.key.remoteJid || '';
  const senderTag = senderJid ? `@${senderJid.split('@')[0]}` : 'Unknown';
  const header = `*Anti-Delete Recovered*\nFrom: ${senderTag}\nChat: ${original.key.remoteJid}`;
  const mentions = senderJid ? [senderJid] : [];

  try {
    const mContent = original.message;
    if (mContent.imageMessage) {
      const stream = await downloadContentFromMessage(mContent.imageMessage, 'image');
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      await sock.sendMessage(dest, {
        image: Buffer.concat(chunks),
        caption: `${header}${mContent.imageMessage.caption ? `\n\n${mContent.imageMessage.caption}` : ''}`,
        mentions
      });
    } else if (mContent.videoMessage) {
      const stream = await downloadContentFromMessage(mContent.videoMessage, 'video');
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      await sock.sendMessage(dest, {
        video: Buffer.concat(chunks),
        caption: `${header}${mContent.videoMessage.caption ? `\n\n${mContent.videoMessage.caption}` : ''}`,
        mentions
      });
    } else if (mContent.audioMessage) {
      const stream = await downloadContentFromMessage(mContent.audioMessage, 'audio');
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      await sock.sendMessage(dest, { text: header, mentions });
      await sock.sendMessage(dest, { audio: Buffer.concat(chunks), mimetype: 'audio/mpeg', ptt: Boolean(mContent.audioMessage.ptt) });
    } else {
      const text =
        mContent.conversation ||
        mContent.extendedTextMessage?.text ||
        '[Unsupported deleted media type]';
      await sock.sendMessage(dest, { text: `${header}\n\n${text}`, mentions });
    }
  } catch {
    // Ignore transient recovery failures
  }
}

function ensureAntiDeleteListener(sock, config) {
  if (!sock?.ev || sock.ev[LISTENER_KEY]) return;
  sock.ev[LISTENER_KEY] = true;

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages?.[0];
    if (!msg) return;

    const proto = msg.message?.protocolMessage;
    if (proto?.type === 0 && proto.key?.id) {
      const mode = loadSettings().antidelete;
      if (mode && mode !== 'off') {
        await recoverDeleted(sock, config, mode, proto.key);
      }
      return;
    }

    cacheMessage(msg);
  });

  sock.ev.on('messages.update', async (updates) => {
    const mode = loadSettings().antidelete;
    if (!mode || mode === 'off') return;

    for (const u of updates || []) {
      if (u.update?.messageStubType === 1 || u.update?.message === null) {
        await recoverDeleted(sock, config, mode, u.key);
      }
    }
  });
}

export default {
  command: 'antidelete',
  aliases: ['antidel'],
  category: 'owner',
  description: 'Recover deleted text and media messages to owner DM or the current chat.',
  usage: 'antidelete <on|dm|chat|off|status>',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    ensureAntiDeleteListener(sock, config);

    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on' || action === 'dm') {
      settings.antidelete = 'dm';
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Antidelete enabled (deleted messages will be sent to Owner DM).' }, { quoted: m });
    }

    if (action === 'chat') {
      settings.antidelete = 'chat';
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Antidelete enabled (deleted messages will be reposted in chat).' }, { quoted: m });
    }

    if (action === 'off') {
      settings.antidelete = 'off';
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Antidelete disabled.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      {
        text: `Antidelete status: *${(settings.antidelete || 'off').toUpperCase()}*\nUsage: ${prefix}antidelete dm | chat | off`
      },
      { quoted: m }
    );
  }
};
