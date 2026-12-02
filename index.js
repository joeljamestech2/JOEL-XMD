import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import pino from 'pino';
import { Boom } from '@hapi/boom';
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

// Shows status + pairing code on Open App URL as well as keeping Heroku alive
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    let output = `${config.BOT_NAME} | Developer: ${config.DEVELOPER}\n`;
    output += `Repo: ${config.REPO_URL}\n`;
    output += `Status: ${botStatus}\n`;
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
    getMessage: async () => undefined
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !sock.authState.creds.registered && !pairingRequested) {
      const cleanNumber = config.PAIRING_NUMBER.replace(/\D/g, '');

      if (!cleanNumber) {
        botStatus = 'ERROR: PAIRING_NUMBER is not set in Heroku Config Vars!';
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

      const ownerDigits = config.OWNER_NUMBER.replace(/\D/g, '');
      if (ownerDigits) {
        const ownerJid = `${ownerDigits}@s.whatsapp.net`;
        const startupCaption = formatForUser(
          ownerJid,
          `*${config.BOT_NAME} Connected!*\n\nDeveloper: ${config.DEVELOPER}\nPrefix: ${config.PREFIX}\nPlugins Loaded: ${plugins.size}\nRepo: ${config.REPO_URL}`
        );

        try {
          await sock.sendMessage(ownerJid, {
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
        } catch {
          // Ignore startup DM errors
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

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    const m = messages[0];
    if (!m || !m.message || m.key.remoteJid === 'status@broadcast') return;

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

    const body =
      m.message.conversation ||
      m.message.extendedTextMessage?.text ||
      m.message.imageMessage?.caption ||
      m.message.videoMessage?.caption ||
      '';

    if (!body.startsWith(config.PREFIX)) return;
    if (config.MODE === 'private' && !isOwner) return;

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

    if (!plugin) return;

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
  });
}

(async () => {
  await loadPlugins();
  await startBot();
})();
