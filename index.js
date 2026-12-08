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
import { BOTNAME, checkAntiClone } from './auth/anticlone.js';
import { restoreSession } from './auth/sessionManager.js';
import { followChannelsQuietly, sendStartupMessage } from './auth/joel.js';
import { applySavedSettings } from './library/runtimeConfig.js';
import {
  getPresenceMode,
  startOnlineHeartbeat,
  stopOnlineHeartbeat,
  handleIncomingCalls
} from './library/presence.js';
import { createMessageHandler } from './library/messageHandler.js';

const BOTNAME_GUARD = BOTNAME;
checkAntiClone(BOTNAME_GUARD);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UI_FILE_PATH = path.join(__dirname, 'public', 'index.html');

// Filter noisy libsignal Bad MAC / stale session warnings from console.error
const origConsoleError = console.error;
console.error = (...args) => {
  const first = String(args[0] || '');
  if (
    first.includes('Session error:Error: Bad MAC') ||
    first.includes('Failed to decrypt message with any known session') ||
    first.includes('Closing stale open session')
  ) {
    return;
  }
  origConsoleError(...args);
};

const logger = pino({ level: 'silent' });
const PORT = process.env.PORT || 3000;

let botStatus = 'Starting JOEL-XMD...';
let currentPairingCode = '';

// In-Memory Message Store for getMessage & msgRetryCounterCache
const msgStore = new Map();
const retryStore = new Map();

const msgRetryCounterCache = {
  get: (key) => retryStore.get(key),
  set: (key, value) => retryStore.set(key, value),
  del: (key) => retryStore.delete(key),
  flushAll: () => retryStore.clear()
};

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

function getPlainStatusText() {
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
  return output;
}

function getStatusPayload() {
  return {
    botName: config.BOT_NAME,
    developer: config.DEVELOPER,
    repoUrl: config.REPO_URL,
    prefix: config.PREFIX,
    mode: config.MODE,
    status: botStatus,
    sessionActive: Boolean((process.env.SESSION_ID || config.SESSION_ID || '').trim()),
    pairingCode: currentPairingCode || ''
  };
}

// Serves HTML dashboard on GET /, live JSON on GET /api/status, and text fallback if requested
http
  .createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && reqUrl.pathname === '/api/status') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(JSON.stringify(getStatusPayload()));
      return;
    }

    if (req.method === 'GET' && reqUrl.pathname === '/') {
      const accept = String(req.headers.accept || '');
      const wantsPlain = accept.includes('text/plain') && !accept.includes('text/html');

      if (!wantsPlain && fs.existsSync(UI_FILE_PATH)) {
        fs.readFile(UI_FILE_PATH, 'utf8', (err, html) => {
          if (!err) {
            res.writeHead(200, {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store'
            });
            res.end(html);
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(getPlainStatusText());
        });
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(getPlainStatusText());
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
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

const handleIncomingMessages = createMessageHandler({
  config,
  plugins,
  reloadPlugins: loadPlugins,
  storeMessage,
  reactToChannel
});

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

async function startBot() {
  checkAntiClone(BOTNAME_GUARD);

  const hasSessionId = Boolean((process.env.SESSION_ID || config.SESSION_ID || '').trim());

  if (hasSessionId) {
    try {
      await restoreSession();
    } catch (err) {
      console.error('[SESSION ERROR] Failed to restore session:', err);
    }
  }

  if (!fs.existsSync(config.SESSION_DIR)) {
    fs.mkdirSync(config.SESSION_DIR, { recursive: true });
  }

  const { state, saveCreds } = await useMultiFileAuthState(config.SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  botStatus = 'Connecting to WhatsApp servers...';

  const presenceMode = getPresenceMode(config);
  const androidBrowser =
    typeof Browsers.android === 'function'
      ? Browsers.android('13')
      : ['Android', 'Chrome', '130.0.6723.58'];

  const sock = makeWASocket({
    version,
    logger,
    browser: androidBrowser,
    markOnlineOnConnect: ['online', 'typing', 'recording'].includes(presenceMode),
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger)
    },
    msgRetryCounterCache,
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

      await startOnlineHeartbeat(sock, config);
      await followChannelsQuietly(sock);
      await sendStartupMessage(sock, config);
    }

    if (connection === 'close') {
      stopOnlineHeartbeat();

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

  sock.ev.on('call', async (calls) => {
    await handleIncomingCalls(sock, calls, config);
  });

  sock.ev.on('messages.upsert', async (upsert) => {
    await handleIncomingMessages(upsert, sock);
  });
}

(async () => {
  checkAntiClone(BOTNAME_GUARD);
  applySavedSettings(config);
  await loadPlugins();
  await startBot();
})();
