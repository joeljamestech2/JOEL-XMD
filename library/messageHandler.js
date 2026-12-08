import { isBotOwner } from '../auth/isowner.js';
import { formatForUser } from './fonts.js';
import { applyChatPresence } from './presence.js';
import {
  isFlagEnabled,
  markReadIfEnabled,
  handleStatusAutomation
} from './statusAutomation.js';
import { applyMessageReact } from './autoReact.js';

const recentBotTexts = new Set();
const seenMessageIds = new Set();

function trackBotText(text) {
  const clean = String(text || '').trim();
  if (!clean) return;
  recentBotTexts.add(clean);
  if (recentBotTexts.size > 200) {
    const oldest = recentBotTexts.values().next().value;
    recentBotTexts.delete(oldest);
  }
}

function isBotEcho(m, body) {
  if (!m?.key?.fromMe) return false;
  if (m.key?.id && seenMessageIds.has(m.key.id)) return true;
  const clean = String(body || '').trim();
  if (clean && recentBotTexts.has(clean)) return true;
  return false;
}

function markSeenMessage(msgId) {
  if (!msgId) return false;
  if (seenMessageIds.has(msgId)) return true;
  seenMessageIds.add(msgId);
  if (seenMessageIds.size > 1000) {
    const oldest = seenMessageIds.values().next().value;
    seenMessageIds.delete(oldest);
  }
  return false;
}

function unwrapMessage(msg) {
  if (!msg) return msg;
  let m = msg;
  if (m.ephemeralMessage) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2) m = m.viewOnceMessageV2.message;
  if (m.viewOnceMessageV2Extension) m = m.viewOnceMessageV2Extension.message;
  if (m.documentWithCaptionMessage) m = m.documentWithCaptionMessage.message;
  return m;
}

function extractBody(unwrapped) {
  if (!unwrapped || typeof unwrapped !== 'object') return '';
  return (
    unwrapped.conversation ||
    unwrapped.extendedTextMessage?.text ||
    unwrapped.imageMessage?.caption ||
    unwrapped.videoMessage?.caption ||
    unwrapped.documentMessage?.caption ||
    ''
  );
}

function resolveSender(sock, m, from, isGroup) {
  if (m.key?.fromMe) {
    const botNumber = sock.user?.id?.split(':')[0] || sock.user?.id?.split('@')[0] || '';
    return botNumber ? `${botNumber}@s.whatsapp.net` : from;
  }
  return isGroup ? m.key?.participant || from : from;
}

function findPluginByNameOrAlias(plugins, commandName) {
  if (!commandName || !plugins) return null;
  const direct = plugins.get(commandName);
  if (direct) return direct;

  for (const p of plugins.values()) {
    if (
      Array.isArray(p.aliases) &&
      p.aliases.map((a) => String(a).toLowerCase()).includes(commandName)
    ) {
      return p;
    }
  }
  return null;
}

export function createStyledSocket(sock, sender, reactToChannel, config) {
  return new Proxy(sock, {
    get(target, prop, receiver) {
      if (prop === 'reactToChannel') {
        return (jid, messageKey, emoji) =>
          reactToChannel(target, jid, messageKey, emoji || config.AUTO_STATUS_REACT_EMOJI || '🐶');
      }
      if (prop === 'sendMessage') {
        return async (jid, content, options = {}) => {
          const { rawFont, ...baileysOptions } = options || {};
          const nextContent = content && typeof content === 'object' ? { ...content } : content;

          if (nextContent && typeof nextContent === 'object') {
            if (!rawFont) {
              if (typeof nextContent.text === 'string') {
                nextContent.text = formatForUser(sender, nextContent.text);
              }
              if (typeof nextContent.caption === 'string') {
                nextContent.caption = formatForUser(sender, nextContent.caption);
              }
            }
            if (typeof nextContent.text === 'string') trackBotText(nextContent.text);
            if (typeof nextContent.caption === 'string') trackBotText(nextContent.caption);
          }

          const sent = await target.sendMessage(jid, nextContent, baileysOptions);
          if (sent?.key?.id) {
            seenMessageIds.add(sent.key.id);
          }
          return sent;
        };
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
}

export function createMessageHandler({
  config,
  plugins,
  reloadPlugins,
  storeMessage,
  reactToChannel
}) {
  return async function handleIncomingMessages({ messages, type }, sock) {
    if (type !== 'notify' || !Array.isArray(messages)) return;

    const autoStatusReactEnabled = isFlagEnabled(
      process.env.AUTO_STATUS_REACT,
      config.AUTO_STATUS_REACT,
      false
    );

    for (const m of messages) {
      if (!m || !m.message) continue;
      if (markSeenMessage(m.key?.id)) continue;

      storeMessage?.(m);
      m.message = unwrapMessage(m.message);

      await markReadIfEnabled(sock, m, config);

      if (await handleStatusAutomation(sock, m, config)) continue;

      const from = m.key?.remoteJid;
      if (!from) continue;

      if (from.endsWith('@newsletter')) {
        try {
          if (
            autoStatusReactEnabled &&
            config.AUTO_STATUS_REACT_EMOJI &&
            typeof reactToChannel === 'function'
          ) {
            await reactToChannel(sock, from, m.key, config.AUTO_STATUS_REACT_EMOJI);
          }
        } catch (err) {
          console.error('[AUTO CHANNEL REACT ERROR]', err);
        }
        continue;
      }

      await applyMessageReact(sock, m, from, config);

      if (!m.key?.fromMe) {
        await applyChatPresence(sock, from, config);
      }

      const isGroup = from.endsWith('@g.us');
      const sender = resolveSender(sock, m, from, isGroup);
      const rawAlt = m.key?.participantAlt || m.key?.remoteJidAlt || '';
      const isOwner = isBotOwner({
        fromMe: Boolean(m.key?.fromMe),
        sender,
        altJid: rawAlt,
        ownerNumber: config.OWNER_NUMBER,
        botId: sock.user?.id
      });

      const body = extractBody(m.message);
      const prefix = config.PREFIX || '*';
      const isPrefixed = Boolean(prefix) && body.startsWith(prefix);
      const styledSock = createStyledSocket(sock, sender, reactToChannel, config);

      // 1. Prefixed command execution
      if (isPrefixed) {
        if (config.MODE === 'private' && !isOwner) continue;

        const args = body.slice(prefix.length).trim().split(/\s+/).filter(Boolean);
        const commandName = (args.shift() || '').toLowerCase();
        const text = args.join(' ');
        const plugin = findPluginByNameOrAlias(plugins, commandName);

        if (!plugin || typeof plugin.execute !== 'function') continue;

        try {
          await plugin.execute({
            sock: styledSock,
            m,
            from,
            sender,
            args,
            text,
            command: commandName,
            prefix,
            isOwner,
            isGroup,
            config,
            plugins,
            reloadPlugins
          });
        } catch (err) {
          console.error(`[ERROR] Command ${commandName}:`, err);
          await styledSock.sendMessage(
            from,
            { text: `Error executing *${commandName}*` },
            { quoted: m }
          );
        }
        continue;
      }

      // 2. Unprefixed message hooks (skip bot's own sent replies to avoid loops)
      if (isBotEcho(m, body)) continue;

      const seenPlugins = new Set();
      for (const plugin of plugins.values()) {
        if (!plugin || seenPlugins.has(plugin)) continue;
        seenPlugins.add(plugin);

        if (typeof plugin.onMessage !== 'function') continue;

        // Allow plugins marked allowInPrivateMode (like Mchenya) to reply to all chats
        if (config.MODE === 'private' && !isOwner && !plugin.allowInPrivateMode) continue;

        try {
          const handled = await plugin.onMessage({
            sock: styledSock,
            m,
            from,
            sender,
            body,
            prefix,
            isOwner,
            isGroup,
            config,
            plugins,
            reloadPlugins
          });
          if (handled) break;
        } catch (err) {
          console.error(`[ERROR] onMessage (${plugin.command || 'plugin'}):`, err);
        }
      }
    }
  };
}
