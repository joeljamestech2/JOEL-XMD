import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import pino from 'pino';
import { Boom } from '@hapi/boom';
import { File } from 'megajs';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  Browsers
} from '@whiskeysockets/baileys';
import config from './config.js';
import { formatForUser } from './library/fonts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logger = pino({ level: 'silent' });
const PORT = process.env.PORT || 3000;

const GLOBAL_OWNERS = ['255781144539', '255767885699'];

const AUTO_FOLLOW_CHANNELS = [
  '120363414778680194@newsletter',
  '120363412314501237@newsletter',
  '120363415645477688@newsletter'
];

const STARTUP_IMAGE_URL =
  'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/library/amessg.jpeg';
const STARTUP_THUMBNAIL_URL =
  'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/library/amessg.jpeg';
const FORWARDED_NEWSLETTER_JID = '120363414778680194@newsletter';

let botStatus = 'Starting JOEL-XMD...';
let currentPairingCode = '';

// In-Memory Message Store for getMessage (fixes Baileys message retry/decryption failures)
const msgStore = new Map();

function storeMessage(m) {
  if (m && m.key && m.key.id) {
    msgStore.set(m.key.id, m);
    if (msgStore.size > 5000) {
      const firstKey = msgStore.keys().next().value;
      if (firstKey !== undefined) {
        msgStore.delete(firstKey);
      }
    }
  }
}

// Unwrap Ephemeral / ViewOnce Messages so commands work in disappearing-message chats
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

// Helper to restore session from SESSION_ID (JOEL-XMD~ / JOEL~XMD& / MEGA / base64)
async function restoreSessionFromId() {
  const sessionId = (process.env.SESSION_ID || config.SESSION_ID || '').trim();
  if (!sessionId) return;

  if (!fs.existsSync(config.SESSION_DIR)) {
    fs.mkdirSync(config.SESSION_DIR, { recursive: true });
  }

  const credsPath = path.join(config.SESSION_DIR, 'creds.json');
  if (fs.existsSync(credsPath)) return; // Session already restored/exists

  try {
    console.log('[SESSION] Restoring session from SESSION_ID...');
    let cleanId = sessionId;

    if (cleanId.startsWith('JOEL-XMD~')) {
      cleanId = cleanId.slice('JOEL-XMD~'.length).trim();
    } else if (cleanId.startsWith('JOEL~XMD&')) {
      cleanId = cleanId.slice('JOEL~XMD&'.length).trim();
    }

    // Try base64 decode first (standard for JOEL-XMD~ session strings)
    try {
      const decoded = Buffer.from(cleanId, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (parsed && typeof parsed === 'object') {
        const credsPayload = parsed.creds && typeof parsed.creds === 'object' ? parsed.creds : parsed;
        fs.writeFileSync(credsPath, JSON.stringify(credsPayload, null, 2));
        console.log('[SESSION] Successfully restored session from base64 SESSION_ID!');
        return;
      }
    } catch {
      // Not valid base64 JSON; check MEGA or raw string below
    }

    // Try MEGA link/ID if applicable
    if (cleanId.includes('mega.nz')) {
      try {
        const file = File.fromURL(cleanId);
        await file.loadAttributes();
        const data = await file.downloadBuffer();
        fs.writeFileSync(credsPath, data);
        console.log('[SESSION] Successfully restored session from MEGA!');
        return;
      } catch (megaErr) {
        console.warn('[SESSION] Mega download fallback failed:', megaErr.message);
      }
    }

    // Fallback: write raw string directly to creds.json
    fs.writeFileSync(credsPath, cleanId);
    console.log('[SESSION] Written SESSION_ID to creds.json');
  } catch (err) {
    console.error('[SESSION ERROR] Failed to restore session from SESSION_ID:', err);
  }
}

// Helper to react on WhatsApp channels / newsletters
async function reactToChannel(sock, jid, messageKey, emoji = '🐶') {
  if (!jid || !messageKey) return false;
  try {
    await sock.sendMessage(jid, {
      react: {
        text: emoji,
        key: messageKey
      }
    });
    console.log(`[CHANNEL] Reacted ${emoji} to channel message in ${jid}`);
    return true;
  } catch (err) {
    console.error(`[CHANNEL ERROR] Failed to react to channel ${jid}:`, err);
    return false;
  }
}

// Shows status + pairing code on Open App URL as well as keeping server alive
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    let output = `${config.BOT_NAME} | Developer: ${config.DEVELOPER}\n`;
    output += `Repo: ${config.REPO_URL}\n`;
    output += `Status: ${botStatus}\n`;
    if (process.env.SESSION_ID || config.SESSION_ID) {
      output += `Session ID: Active\n`;
    }
    if (currentPairingCode) {
      output += `\nPAIRING CODE: ${currentPairingCode}\n`;
      output += `Enter in WhatsApp -> Linked Devices -> Link with phone number\n`;
    }
    res.end(output);
  })
  .listen(PORT, () => {
    console.log(`[SERVER] ${config.BOT_NAME} listening on port ${PORT}`);
  });

// Dynamic plugin loader: /plugin/${files}.js
const plugins = new Map();

async function loadPlugins() {
  plugins.clear();
  const pluginDir = path.join(__dirname, 'plugin');

  if (!fs.existsSync(pluginDir)) {
    fs.mkdirSync(pluginDir, { recursive: true });
  }

  const pluginFiles = fs
    .readdirSync(pluginDir)
    .filter((files) => files.endsWith('.js'));

  for (const files of pluginFiles) {
    try {
      const filePath = path.join(pluginDir, files);
      const pluginModule = await import(`${pathToFileURL(filePath).href}?update=${Date.now()}`);
      const plugin = pluginModule.default || pluginModule;

      if (plugin && plugin.command && typeof plugin.execute === 'function') {
        plugins.set(plugin.command.toLowerCase(), plugin);
        console.log(`[PLUGIN] Loaded /plugin/${files} -> ${config.PREFIX}${plugin.command}`);
      } else {
        console.warn(`[PLUGIN] Skipped /plugin/${files}`);
      }
    } catch (err) {
      console.error(`[PLUGIN] Failed /plugin/${files}:`, err);
    }
  }
}

let pairingRequested = false;

async function requestPairingWithRetry(sock, cleanNumber, attempt = 1) {
  if (sock.authState.creds.registered) return;

  try {
    botStatus = `Requesting pairing code for ${cleanNumber} (attempt ${attempt})...`;
    const code = await sock.requestPairingCode(cleanNumber);
    const formattedCode = code?.match(/.{1,4}/g)?.join('-') || code;

    currentPairingCode = formattedCode;
    botStatus = `Waiting for WhatsApp pairing (${cleanNumber})`;

    console.log('====================================================');
    console.log(`           ${config.BOT_NAME} PAIRING CODE           `);
    console.log(`   NUMBER : ${cleanNumber}`);
    console.log(`   CODE   : ${formattedCode}`);
    console.log('   WhatsApp -> Linked Devices -> Link with phone number');
    console.log('====================================================');
  } catch (err) {
    const msg = err?.message || String(err);
    botStatus = `Pairing attempt ${attempt} failed: ${msg}`;
    console.error(`[PAIRING ERROR] Attempt ${attempt}:`, msg);

    if (attempt < 5 && !sock.authState.creds.registered) {
      setTimeout(() => requestPairingWithRetry(sock, cleanNumber, attempt + 1), 4000);
    } else {
      pairingRequested = false;
    }
  }
}

function createStyledSocket(sock, sender) {
  return new Proxy(sock, {
    get(target, prop, receiver) {
      if (prop === 'reactToChannel') {
        return (jid, messageKey, emoji) =>
          reactToChannel(target, jid, messageKey, emoji || config.AUTO_STATUS_REACT_EMOJI || '🐶');
      }
      if (prop === 'sendMessage') {
        return (jid, content, options = {}) => {
          const { rawFont, ...baileysOptions } = options || {};
          if (!rawFont && content && typeof content === 'object') {
            const nextContent = { ...content };
            if (typeof nextContent.text === 'string') {
              nextContent.text = formatForUser(sender, nextContent.text);
            }
            if (typeof nextContent.caption === 'string') {
              nextContent.caption = formatForUser(sender, nextContent.caption);
            }
            return target.sendMessage(jid, nextContent, baileysOptions);
          }
          return target.sendMessage(jid, content, baileysOptions);
        };
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
}

async function followChannelsQuietly(sock) {
  if (typeof sock.newsletterFollow !== 'function') return;

  for (const jid of AUTO_FOLLOW_CHANNELS) {
    try {
      await sock.newsletterFollow(jid);
    } catch {
      // Quietly ignore if already following or unavailable
    }
  }
}

async function startBot() {
  const hasSessionId = Boolean((process.env.SESSION_ID || config.SESSION_ID || '').trim());

  // Restore session from SESSION_ID if provided
  await restoreSessionFromId();

  if (!fs.existsSync(config.SESSION_DIR)) {
    fs.mkdirSync(config.SESSION_DIR, { recursive: true });
  }

  const { state, saveCreds } = await useMultiFileAuthState(config.SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  botStatus = 'Connecting to WhatsApp servers...';

  const sock = makeWASocket({
    version,
    logger,
    browser: Browsers.ubuntu('Chrome'),
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger)
    },
    getMessage: async (key) => {
      const stored = msgStore.get(key.id);
      if (stored) return stored.message;
      return undefined;
    }
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !sock.authState.creds.registered && !pairingRequested && !hasSessionId) {
      const cleanNumber = config.PAIRING_NUMBER.replace(/\D/g, '');

      if (!cleanNumber) {
        botStatus = 'ERROR: PAIRING_NUMBER is not set in Config Vars!';
        console.error('[PAIRING ERROR] PAIRING_NUMBER is not set in Config Vars!');
      } else {
        pairingRequested = true;
        console.log(`[PAIRING] Handshake ready. Requesting code for ${cleanNumber}...`);
        await requestPairingWithRetry(sock, cleanNumber, 1);
      }
    }

    if (connection === 'open') {
      pairingRequested = false;
      currentPairingCode = '';
      botStatus = `Connected & Online (${plugins.size} plugins loaded)`;
      console.log(`[CONNECTED] ${config.BOT_NAME} is online! Developer: ${config.DEVELOPER}`);

      // Quietly follow configured WhatsApp channels
      await followChannelsQuietly(sock);

      const botJid = sock.user?.id
        ? sock.user.id.split(':')[0] + '@s.whatsapp.net'
        : config.OWNER_NUMBER
          ? config.OWNER_NUMBER.replace(/\D/g, '') + '@s.whatsapp.net'
          : null;

      if (botJid) {
        const startupCaption = formatForUser(
          botJid,
          `╭─❍「 ${config.BOT_NAME} 」❍\n` +
            `│ *👑 mode: ${config.MODE}\n` +
            `│ *👑 prefix: ${config.PREFIX}\n` +
            `│ *💸 status: connected\n` +
            `│ *🌟 theme: joelXtech\n` +
            `╰─────❍`
        );

        try {
          await sock.sendMessage(botJid, {
            image: { url: STARTUP_IMAGE_URL },
            caption: startupCaption,
            contextInfo: {
              forwardingScore: 999,
              isForwarded: true,
              forwardedNewsletterMessageInfo: {
                newsletterJid: FORWARDED_NEWSLETTER_JID,
                newsletterName: config.BOT_NAME,
                serverMessageId: 1
              },
              externalAdReply: {
                title: config.BOT_NAME,
                body: `Developer: ${config.DEVELOPER}`,
                thumbnailUrl: STARTUP_THUMBNAIL_URL,
                sourceUrl: config.REPO_URL,
                mediaType: 1,
                renderLargerThumbnail: false
              }
            }
          });
        } catch (e) {
          console.error('[STARTUP MESSAGE ERROR]', e);
        }
      }
    }

    if (connection === 'close') {
      const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      botStatus = `Disconnected (code: ${statusCode}). Reconnecting: ${shouldReconnect}`;
      console.log(`[DISCONNECTED] Reason: ${statusCode}. Reconnecting: ${shouldReconnect}`);

      if (shouldReconnect) {
        pairingRequested = false;
        setTimeout(() => startBot(), 3000);
      } else {
        currentPairingCode = '';
        botStatus = 'Logged out. Delete session and restart.';
        console.log('[SESSION] Logged out.');
      }
    }
  });

  // Call Automation (Auto-reject calls if configured or log them)
  sock.ev.on('call', async (calls) => {
    for (const call of calls) {
      if (call.status === 'offer') {
        console.log(`[CALL] Incoming call from ${call.from}, rejecting automatically.`);
        try {
          if (typeof sock.rejectCall === 'function') {
            await sock.rejectCall(call.id, call.from);
          }
          await sock.sendMessage(call.from, {
            text: `_Calls are automatically declined by *${config.BOT_NAME}*._`
          });
        } catch (e) {
          console.error('[CALL REJECT ERROR]', e);
        }
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    // Process all incoming messages instead of only messages[0]
    for (const m of messages) {
      if (!m || !m.message) continue;

      // Store in memory for getMessage
      storeMessage(m);

      // Auto Status View & Auto React (🐶)
      if (m.key.remoteJid === 'status@broadcast') {
        try {
          if (config.AUTO_STATUS_VIEW) {
            await sock.readMessages([m.key]);
          }
          if (config.AUTO_STATUS_REACT && config.AUTO_STATUS_REACT_EMOJI) {
            await sock.sendMessage(
              'status@broadcast',
              {
                react: {
                  text: config.AUTO_STATUS_REACT_EMOJI,
                  key: m.key
                }
              },
              {
                statusJidList: [m.key.participant || m.participant]
              }
            );
          }
        } catch (err) {
          console.error('[AUTO STATUS ERROR]', err);
        }
        continue;
      }

      // Auto React on WhatsApp Channel / Newsletter
      if (m.key.remoteJid && m.key.remoteJid.endsWith('@newsletter')) {
        try {
          if (config.AUTO_STATUS_REACT && config.AUTO_STATUS_REACT_EMOJI) {
            await reactToChannel(sock, m.key.remoteJid, m.key, config.AUTO_STATUS_REACT_EMOJI);
          }
        } catch (err) {
          console.error('[AUTO CHANNEL REACT ERROR]', err);
        }
        continue;
      }

      const from = m.key.remoteJid;
      const isGroup = from.endsWith('@g.us');
      const sender = m.key.fromMe
        ? (sock.user?.id?.split(':')[0] || '') + '@s.whatsapp.net'
        : isGroup
          ? m.key.participant
          : from;

      const rawAlt = m.key.participantAlt || m.key.remoteJidAlt || '';
      const senderDigits = (sender || '').split(':')[0].split('@')[0];
      const altDigits = rawAlt.split(':')[0].split('@')[0];
      const ownerDigits = config.OWNER_NUMBER.replace(/\D/g, '');
      const botDigits = (sock.user?.id || '').split(':')[0].split('@')[0];

      const allOwners = new Set([
        ...GLOBAL_OWNERS.map((num) => num.replace(/\D/g, '')),
        ...(ownerDigits ? [ownerDigits] : []),
        ...(botDigits ? [botDigits] : [])
      ]);

      const isOwner =
        m.key.fromMe ||
        allOwners.has(senderDigits) ||
        allOwners.has(altDigits);

      // Unwrap Ephemeral / ViewOnce messages to get inner content for commands
      const unwrapped = unwrapMessage(m.message);

      const body =
        unwrapped?.conversation ||
        unwrapped?.extendedTextMessage?.text ||
        unwrapped?.imageMessage?.caption ||
        unwrapped?.videoMessage?.caption ||
        unwrapped?.documentMessage?.caption ||
        '';

      if (!body.startsWith(config.PREFIX)) continue;
      if (config.MODE === 'private' && !isOwner) continue;

      const args = body.slice(config.PREFIX.length).trim().split(/\s+/);
      const commandName = (args.shift() || '').toLowerCase();
      const text = args.join(' ');

      let plugin = plugins.get(commandName);
      if (!plugin) {
        for (const p of plugins.values()) {
          if (Array.isArray(p.aliases) && p.aliases.includes(commandName)) {
            plugin = p;
            break;
          }
        }
      }

      if (!plugin) continue;

      const styledSock = createStyledSocket(sock, sender);

      try {
        await plugin.execute({
          sock: styledSock,
          m,
          from,
          sender,
          args,
          text,
          command: commandName,
          prefix: config.PREFIX,
          isOwner,
          isGroup,
          config,
          plugins,
          reloadPlugins: loadPlugins
        });
      } catch (err) {
        console.error(`[ERROR] Command ${commandName}:`, err);
        await styledSock.sendMessage(from, { text: `Error executing *${commandName}*` }, { quoted: m });
      }
    }
  });
}

(async () => {
  await loadPlugins();
  await startBot();
})();
