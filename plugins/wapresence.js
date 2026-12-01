import fs from 'fs';
import path from 'path';
import { dataFile } from '../lib/paths.js';
import store from '../lib/lightweight_store.js';

const MONGO_URL = process.env.MONGO_URL;
const POSTGRES_URL = process.env.POSTGRES_URL;
const MYSQL_URL = process.env.MYSQL_URL;
const SQLITE_URL = process.env.DB_URL;

const HAS_DB = !!(
    MONGO_URL ||
    POSTGRES_URL ||
    MYSQL_URL ||
    SQLITE_URL
);

const SETTINGS = {
    autotyping: 'autotyping.json',
    autorecording: 'autorecording.json',
    alwaysonline: 'alwaysonline.json'
};

const presenceTimers = new WeakMap();

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// ==========================================
// SETTINGS STORAGE
// ==========================================

async function getConfig(name) {
    try {
        if (HAS_DB) {
            const config = await store.getSetting('global', name);
            return config || { enabled: false };
        }

        const configPath = dataFile(SETTINGS[name]);

        if (!fs.existsSync(configPath)) {
            const dir = path.dirname(configPath);

            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }

            fs.writeFileSync(
                configPath,
                JSON.stringify({ enabled: false }, null, 2)
            );
        }

        return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch (error) {
        console.error(`Error loading ${name} settings:`, error);
        return { enabled: false };
    }
}

async function saveConfig(name, config) {
    if (HAS_DB) {
        await store.saveSetting('global', name, config);
        return;
    }

    const configPath = dataFile(SETTINGS[name]);
    const dir = path.dirname(configPath);

    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(
        configPath,
        JSON.stringify(config, null, 2)
    );
}

async function isEnabled(name) {
    const config = await getConfig(name);
    return !!config.enabled;
}

async function isGhostModeActive() {
    try {
        const ghostMode = await store.getSetting('global', 'stealthMode');
        return !!ghostMode?.enabled;
    } catch {
        return false;
    }
}

// ==========================================
// AUTOTYPING
// ==========================================

export async function isAutotypingEnabled() {
    return isEnabled('autotyping');
}

export async function handleAutotypingForMessage(
    sock,
    chatId,
    userMessage = ''
) {
    if (await isGhostModeActive()) return false;
    if (!(await isAutotypingEnabled())) return false;

    try {
        await sock.presenceSubscribe(chatId);
        await sock.sendPresenceUpdate('available', chatId);
        await sleep(500);
        await sock.sendPresenceUpdate('composing', chatId);

        const typingDelay = Math.max(
            3000,
            Math.min(8000, String(userMessage).length * 150)
        );

        await sleep(typingDelay);
        await sock.sendPresenceUpdate('paused', chatId);

        return true;
    } catch (error) {
        console.error('Autotyping error:', error);
        return false;
    }
}

export async function handleAutotypingForCommand(sock, chatId) {
    if (await isGhostModeActive()) return false;
    if (!(await isAutotypingEnabled())) return false;

    try {
        await sock.presenceSubscribe(chatId);
        await sock.sendPresenceUpdate('available', chatId);
        await sleep(500);
        await sock.sendPresenceUpdate('composing', chatId);
        await sleep(3000);
        await sock.sendPresenceUpdate('paused', chatId);

        return true;
    } catch (error) {
        console.error('Command autotyping error:', error);
        return false;
    }
}

export async function showTypingAfterCommand(sock, chatId) {
    if (await isGhostModeActive()) return false;
    if (!(await isAutotypingEnabled())) return false;

    try {
        await sock.presenceSubscribe(chatId);
        await sock.sendPresenceUpdate('composing', chatId);
        await sleep(1000);
        await sock.sendPresenceUpdate('paused', chatId);

        return true;
    } catch (error) {
        console.error('Post-command typing error:', error);
        return false;
    }
}

// ==========================================
// AUTORECORDING
// ==========================================

export async function isAutorecordingEnabled() {
    return isEnabled('autorecording');
}

export async function handleAutorecordingForMessage(sock, chatId) {
    if (await isGhostModeActive()) return false;
    if (!(await isAutorecordingEnabled())) return false;

    try {
        await sock.presenceSubscribe(chatId);
        await sock.sendPresenceUpdate('recording', chatId);

        return true;
    } catch (error) {
        console.error('Autorecording error:', error);
        return false;
    }
}

export async function stopAutorecording(sock, chatId) {
    try {
        await sock.sendPresenceUpdate('paused', chatId);
        return true;
    } catch (error) {
        console.error('Stopping autorecording error:', error);
        return false;
    }
}

// ==========================================
// ALWAYS ONLINE
// ==========================================

export async function isAlwaysOnlineEnabled() {
    return isEnabled('alwaysonline');
}

export async function startAlwaysOnline(sock) {
    if (!(await isAlwaysOnlineEnabled())) return false;
    if (await isGhostModeActive()) return false;

    try {
        await sock.sendPresenceUpdate('available');

        // Prevent duplicate timers for the same socket.
        if (presenceTimers.has(sock)) {
            clearInterval(presenceTimers.get(sock));
        }

        const timer = setInterval(async () => {
            try {
                if (await isAlwaysOnlineEnabled()) {
                    if (await isGhostModeActive()) return;
                    await sock.sendPresenceUpdate('available');
                } else {
                    stopAlwaysOnline(sock);
                }
            } catch (error) {
                console.error('Always online refresh error:', error);
            }
        }, 25000);

        presenceTimers.set(sock, timer);
        return true;
    } catch (error) {
        console.error('Always online error:', error);
        return false;
    }
}

export function stopAlwaysOnline(sock) {
    const timer = presenceTimers.get(sock);

    if (timer) {
        clearInterval(timer);
        presenceTimers.delete(sock);
    }

    return true;
}

// ==========================================
// COMMAND HANDLER
// ==========================================

const commands = [
    {
        command: 'autotyping',
        aliases: ['typing', 'autotype'],
        setting: 'autotyping',
        title: '⌨️ AUTOTYPING',
        description: 'Shows typing indicator while processing messages.',
        enabledText: 'The bot will now show typing indicators.',
        disabledText: 'The bot will no longer show typing indicators.'
    },
    {
        command: 'autorecording',
        aliases: ['recording', 'autovoice'],
        setting: 'autorecording',
        title: '🎙️ AUTORECORDING',
        description: 'Shows the voice recording indicator while processing messages.',
        enabledText: 'The bot can now show the recording indicator.',
        disabledText: 'The recording indicator has been disabled.'
    },
    {
        command: 'alwaysonline',
        aliases: ['online', 'autoonline'],
        setting: 'alwaysonline',
        title: '🟢 ALWAYS ONLINE',
        description: 'Keeps the bot presence available while connected.',
        enabledText: 'Always online has been enabled.',
        disabledText: 'Always online has been disabled.'
    }
];

async function handlePresenceCommand(
    sock,
    message,
    args,
    context,
    command
) {
    const chatId = context.chatId || message.key.remoteJid;
    const channelInfo = context.channelInfo || {};

    try {
        const config = await getConfig(command.setting);
        const action = args[0]?.toLowerCase();

        if (!action) {
            const ghostActive = await isGhostModeActive();

            await sock.sendMessage(chatId, {
                text:
                    `*${command.title} STATUS*\n\n` +
                    `*Status:* ${config.enabled ? '✅ Enabled' : '❌ Disabled'}\n` +
                    `*Ghost Mode:* ${ghostActive ? '👻 Active' : '❌ Inactive'}\n` +
                    `*Storage:* ${HAS_DB ? 'Database' : 'File System'}\n\n` +
                    `*Commands:*\n` +
                    `• \`.${command.command} on\`\n` +
                    `• \`.${command.command} off\`\n\n` +
                    `*Description:*\n${command.description}\n\n` +
                    `⚠️ Ghost mode may block presence updates.`,
                ...channelInfo
            }, { quoted: message });

            return;
        }

        if (['on', 'enable'].includes(action)) {
            if (config.enabled) {
                await sock.sendMessage(chatId, {
                    text: `⚠️ *${command.title} is already enabled.*`,
                    ...channelInfo
                }, { quoted: message });

                return;
            }

            config.enabled = true;
            await saveConfig(command.setting, config);

            if (command.setting === 'alwaysonline') {
                await startAlwaysOnline(sock);
            }

            const ghostActive = await isGhostModeActive();

            await sock.sendMessage(chatId, {
                text:
                    `✅ *${command.title} ENABLED!*\n\n` +
                    `${command.enabledText}` +
                    (ghostActive
                        ? '\n\n⚠️ Ghost mode is active, so presence updates may be blocked.'
                        : ''),
                ...channelInfo
            }, { quoted: message });

            return;
        }

        if (['off', 'disable'].includes(action)) {
            if (!config.enabled) {
                await sock.sendMessage(chatId, {
                    text: `⚠️ *${command.title} is already disabled.*`,
                    ...channelInfo
                }, { quoted: message });

                return;
            }

            config.enabled = false;
            await saveConfig(command.setting, config);

            if (command.setting === 'alwaysonline') {
                stopAlwaysOnline(sock);
                await sock.sendPresenceUpdate('unavailable');
            }

            await sock.sendMessage(chatId, {
                text:
                    `❌ *${command.title} DISABLED!*\n\n` +
                    `${command.disabledText}`,
                ...channelInfo
            }, { quoted: message });

            return;
        }

        await sock.sendMessage(chatId, {
            text: `❌ Invalid option!\n\nUse: \`.${command.command} on/off\``,
            ...channelInfo
        }, { quoted: message });

    } catch (error) {
        console.error(`${command.command} error:`, error);

        await sock.sendMessage(chatId, {
            text: `❌ Error processing ${command.command}.`,
            ...channelInfo
        }, { quoted: message });
    }
}

// ==========================================
// EXPORTED PLUGINS
// ==========================================

export const presenceCommands = commands.map(command => ({
    command: command.command,
    aliases: command.aliases,
    category: 'owner',
    description: command.description,
    usage: `.${command.command} <on|off>`,
    ownerOnly: true,

    async handler(sock, message, args, context) {
        return handlePresenceCommand(
            sock,
            message,
            args,
            context,
            command
        );
    }
}));

export default presenceCommands[0];
