
import config from '../config.js';
import CommandHandler from '../lib/commandHandler.js';
import fs from 'fs';
import path from 'path';

const BOT_NAME = 'ᴊᴏᴇʟ xᴍᴅ ʙᴏᴛ';
const NEWSLETTER_JID = '120363317462952356@newsletter';
const NEWSLETTER_NAME = 'ᴊᴏᴇʟ xᴍᴅ ʙᴏᴛ';

function formatTime() {
    return new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: config.timeZone || 'Africa/Dar_es_Salaam'
    });
}

function formatUptime(seconds) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    return `${hrs}h ${mins}m ${secs}s`;
}

function getTimeWish() {
    const hour = Number(
        new Intl.DateTimeFormat('en-US', {
            hour: '2-digit',
            hour12: false,
            timeZone: config.timeZone || 'Africa/Dar_es_Salaam'
        }).format(new Date())
    );

    if (hour < 12) return '🌄 Good Morning';
    if (hour < 17) return '☀️ Good Afternoon';
    if (hour < 20) return '🌇 Good Evening';

    return '🌙 Good Night';
}

function createSection(title, content) {
    return [
        `\`\`\`╭─┴❍「 ${title} 」❍\`\`\``,
        ...content.map(cmd => `\`\`\`│ ${cmd}\`\`\``),
        `\`\`\`╰─┬────❍\`\`\``
    ].join('\n');
}

export default {
    command: 'smenu',
    aliases: ['shelp', 'smart', 'help2'],
    category: 'general',
    description: 'Interactive smart menu with live status',
    usage: '.smenu',
    isPrefixless: true,

    async handler(sock, message, args, context) {
        const chatId = context.chatId || message.key.remoteJid;

        try {
            const pushName = message.pushName || 'User';

            const prefix = Array.isArray(config.prefixes)
                ? config.prefixes[0]
                : config.prefix || '.';

            const readmore = String.fromCharCode(8206).repeat(4001);

            const imagePath = path.join(
                process.cwd(),
                'assets/thumb.png'
            );

            const thumbnail = fs.existsSync(imagePath)
                ? fs.readFileSync(imagePath)
                : null;

            const categories = Array.from(
                CommandHandler.categories.keys()
            );

            const stats = CommandHandler.getDiagnostics();

            const botUptime = formatUptime(process.uptime());
            const timewisher = getTimeWish();

            let menuText = `
\`\`\`╭──❍「 ${BOT_NAME} 」❍\`\`\`
\`\`\`│ ✨ Hi! 👋\`\`\`
\`\`\`│ 🏷️ Name : ${pushName}\`\`\`
\`\`\`│ 🎉 ${timewisher}\`\`\`
\`\`\`╰─┬────❍\`\`\`
\`\`\`╭─┴❍「 BOT STATUS 」❍\`\`\`
\`\`\`│ 👑 Mode : ${config.mode || config.MODE || 'Public'}\`\`\`
\`\`\`│ 🔖 Version : ${config.version || '6.0.0'}\`\`\`
\`\`\`│ 👤 Owner : ${config.botOwner || 'Unknown'}\`\`\`
\`\`\`│ ⚙️ Prefix : ${prefix}\`\`\`
\`\`\`│ 📦 Plugins : ${CommandHandler.commands.size}\`\`\`
\`\`\`│ ⏰ Time : ${formatTime()}\`\`\`
\`\`\`│ 🚀 Uptime : ${botUptime}\`\`\`
\`\`\`╰─┬────❍\`\`\`${readmore}
`;

            // Top commands
            const topCmds = stats
                .slice()
                .filter(cmd => cmd.usage > 0)
                .sort((a, b) => b.usage - a.usage)
                .slice(0, 3);

            if (topCmds.length > 0) {
                menuText += `
\`\`\`╭─┴❍「 TOP COMMANDS 」❍\`\`\`
${topCmds.map((cmd, i) => {
    const rank = ['🥇', '🥈', '🥉'][i];

    return `\`\`\`│ ${rank} ${prefix}${cmd.command} • ${cmd.usage} uses\`\`\``;
}).join('\n')}
\`\`\`╰─┬────❍\`\`\`
`;
            }

            // Dynamic command categories
            for (const category of categories) {
                const commands = CommandHandler.getCommandsByCategory(category);

                if (!commands || commands.length === 0) continue;

                const formattedCommands = commands.map(cmdName => {
                    const isOff = CommandHandler.disabledCommands.has(
                        cmdName.toLowerCase()
                    );

                    const cmdStats = stats.find(
                        s => s.command === cmdName.toLowerCase()
                    );

                    const status = isOff ? '❌' : '✅';

                    let speedTag = '';

                    if (cmdStats && !isOff) {
                        const ms = parseFloat(cmdStats.average_speed);

                        if (ms > 0 && ms < 100) {
                            speedTag = ' ⚡';
                        } else if (ms > 1000) {
                            speedTag = ' 🐢';
                        }
                    }

                    return `${status} ${prefix}${cmdName}${speedTag}`;
                });

                menuText += '\n' + createSection(
                    category.toUpperCase(),
                    formattedCommands
                ) + '\n';
            }

            // Legend
            menuText += `
\`\`\`╭─┴❍「 LEGEND 」❍\`\`\`
\`\`\`│ ✅ Active Command\`\`\`
\`\`\`│ ❌ Disabled Command\`\`\`
\`\`\`│ ⚡ Fast Response\`\`\`
\`\`\`│ 🐢 Slow Response\`\`\`
\`\`\`╰─┬────❍\`\`\`
\`\`\`ᴘᴏᴡᴇʀᴇᴅ ʙʏ ʟᴏʀᴅ ᴊᴏᴇʟ\`\`\`
`;

            const contextInfo = {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: NEWSLETTER_JID,
                    newsletterName: NEWSLETTER_NAME,
                    serverMessageId: -1
                },
                externalAdReply: {
                    title: BOT_NAME,
                    body: 'ᴘᴏᴡᴇʀᴇᴅ ʙʏ ʟᴏʀᴅ ᴊᴏᴇʟ',
                    thumbnailUrl: 'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/mydata/media/joelXtec.jpg',
                    sourceUrl: 'https://whatsapp.com/channel/0029Vak2PevK0IBh2pKJPp2K',
                    mediaType: 1,
                    renderLargerThumbnail: true
                }
            };

            await sock.sendMessage(chatId, {
                react: {
                    text: '⏳',
                    key: message.key
                }
            });

            const messageOptions = thumbnail
                ? {
                    image: thumbnail,
                    caption: menuText,
                    contextInfo
                }
                : {
                    text: menuText,
                    contextInfo
                };

            await sock.sendMessage(
                chatId,
                messageOptions,
                { quoted: message }
            );

            await sock.sendMessage(chatId, {
                react: {
                    text: '✅',
                    key: message.key
                }
            });

        } catch (error) {
            console.error('Menu Error:', error);

            await sock.sendMessage(chatId, {
                text: `❌ *Menu Error*\n\n${error.message}`
            }, { quoted: message });
        }
    }
};
