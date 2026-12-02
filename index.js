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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logger = pino({ level: 'silent' });
const PORT = process.env.PORT || 3000;

// Keep Heroku web dyno alive by binding to $PORT
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(`${config.BOT_NAME} is running!\nDeveloper: ${config.DEVELOPER}\nRepo: ${config.REPO_URL}\n`);
  })
  .listen(PORT, () => {
    console.log(`[SERVER] ${config.BOT_NAME} HTTP keepalive listening on port ${PORT}`);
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
        console.warn(`[PLUGIN] Skipped /plugin/${files} (missing command or execute)`);
      }
    } catch (err) {
      console.error(`[PLUGIN] Failed to load /plugin/${files}:`, err);
    }
  }
}

let pairingRequested = false;
let pairingTimer = null;

async function requestPairingWithRetry(sock, cleanNumber, attempt = 1) {
  if (sock.authState.creds.registered) return;

  try {
    const code = await sock.requestPairingCode(cleanNumber);
    const formattedCode = code?.match(/.{1,4}/g)?.join('-') || code;

    console.log('====================================================');
    console.log(`           ${config.BOT_NAME} PAIRING CODE           `);
    console.log(`   NUMBER : ${cleanNumber}`);
    console.log(`   CODE   : ${formattedCode}`);
    console.log('   WhatsApp -> Linked Devices -> Link with phone number');
    console.log('====================================================');
  } catch (err) {
    console.error(`[PAIRING ERROR] Attempt ${attempt} failed:`, err?.message || err);
    if (attempt < 5 && !sock.authState.creds.registered) {
      pairingTimer = setTimeout(() => {
        requestPairingWithRetry(sock, cleanNumber, attempt + 1);
      }, 4000);
    } else {
      pairingRequested = false;
    }
  }
}

async function startBot() {
  if (!fs.existsSync(config.SESSION_DIR)) {
    fs.mkdirSync(config.SESSION_DIR, { recursive: true });
  }

  const { state, saveCreds } = await useMultiFileAuthState(config.SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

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

  // Print pairing code in Heroku logs when not registered
  if (!sock.authState.creds.registered && !pairingRequested) {
    const cleanNumber = config.PAIRING_NUMBER.replace(/\D/g, '');

    if (!cleanNumber) {
      console.error('====================================================');
      console.error('[PAIRING ERROR] PAIRING_NUMBER is not set!');
      console.error('Set PAIRING_NUMBER in Heroku Config Vars (e.g. 255712345678)');
      console.error('====================================================');
    } else {
      pairingRequested = true;
      console.log(`[PAIRING] Requesting pairing code for ${cleanNumber}...`);
      pairingTimer = setTimeout(() => {
        requestPairingWithRetry(sock, cleanNumber, 1);
      }, 3500);
    }
  }

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === 'open') {
      if (pairingTimer) clearTimeout(pairingTimer);
      pairingRequested = false;
      console.log(`[CONNECTED] ${config.BOT_NAME} is online! Developer: ${config.DEVELOPER}`);

      const ownerDigits = config.OWNER_NUMBER.replace(/\D/g, '');
      if (ownerDigits) {
        try {
          await sock.sendMessage(`${ownerDigits}@s.whatsapp.net`, {
            text: `*${config.BOT_NAME} Connected!*\n\nDeveloper: ${config.DEVELOPER}\nPrefix: ${config.PREFIX}\nPlugins Loaded: ${plugins.size}\nRepo: ${config.REPO_URL}`
          });
        } catch {
          // Ignore startup DM errors
        }
      }
    }

    if (connection === 'close') {
      if (pairingTimer) clearTimeout(pairingTimer);
      const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      console.log(`[DISCONNECTED] Reason: ${statusCode}. Reconnecting: ${shouldReconnect}`);

      if (shouldReconnect) {
        pairingRequested = false;
        setTimeout(() => startBot(), 3000);
      } else {
        console.log('[SESSION] Logged out. Delete ./session and restart to pair again.');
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

    const isOwner =
      m.key.fromMe ||
      (ownerDigits && (senderDigits === ownerDigits || altDigits === ownerDigits)) ||
      senderDigits === botDigits;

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

    try {
      await plugin.execute({
        sock,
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
        plugins
      });
    } catch (err) {
      console.error(`[ERROR] Command ${commandName}:`, err);
      await sock.sendMessage(from, { text: `Error executing *${commandName}*` }, { quoted: m });
    }
  });
}

(async () => {
  await loadPlugins();
  await startBot();
})();