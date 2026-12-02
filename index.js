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
import { restoreSession } from './sessionManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logger = pino({ level: 'silent' });
const PORT = process.env.PORT || 3000;

let botStatus = 'Starting JOEL-XMD...';

http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(
      `${config.BOT_NAME} | Developer: ${config.DEVELOPER}\n` +
      `Repo: ${config.REPO_URL}\n` +
      `Status: ${botStatus}\n`
    );
  })
  .listen(PORT, () => {
    console.log(`[SERVER] ${config.BOT_NAME} listening on port ${PORT}`);
  });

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

async function startBot() {
  try {
    await restoreSession();
  } catch (err) {
    botStatus = `Session Error: ${err.message}`;
    console.error('[SESSION ERROR]', err.message);
    return;
  }

  const { state, saveCreds } = await useMultiFileAuthState(config.SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  botStatus = 'Connecting to WhatsApp...';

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
    const { connection, lastDisconnect } = update;

    if (connection === 'open') {
      botStatus = `Connected & Online (${plugins.size} plugins loaded)`;
      console.log(`[CONNECTED] ${config.BOT_NAME} is online! Developer: ${config.DEVELOPER}`);

      const selfJid = `${sock.user.id.split(':')[0]}@s.whatsapp.net`;
      const ownerDigits = config.OWNER_NUMBER.replace(/\D/g, '');
      const targetJid = ownerDigits ? `${ownerDigits}@s.whatsapp.net` : selfJid;

      try {
        await sock.sendMessage(targetJid, {
          text: `*${config.BOT_NAME} Connected!*\n\nDeveloper: ${config.DEVELOPER}\nPrefix: ${config.PREFIX}\nPlugins Loaded: ${plugins.size}\nRepo: ${config.REPO_URL}`
        });
      } catch {
        // Ignore startup DM errors
      }
    }

    if (connection === 'close') {
      const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      botStatus = `Disconnected (code: ${statusCode}). Reconnecting: ${shouldReconnect}`;
      console.log(`[DISCONNECTED] Reason: ${statusCode}. Reconnecting: ${shouldReconnect}`);

      if (shouldReconnect) {
        setTimeout(() => startBot(), 3000);
      } else {
        botStatus = 'Logged out. Generate a new SESSION_ID on the pairing site.';
        fs.rmSync(config.SESSION_DIR, { recursive: true, force: true });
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
