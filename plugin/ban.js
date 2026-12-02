import fs from 'fs';
import path from 'path';

const BAN_FILE = path.resolve(process.cwd(), 'banned_users.json');

function loadBans() {
  try {
    if (!fs.existsSync(BAN_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(BAN_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveBans(list) {
  fs.writeFileSync(BAN_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function resolveTargetDigits(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant.split(':')[0].split('@')[0];
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0].split(':')[0].split('@')[0];
  }
  return (args.join('') || '').replace(/\D/g, '');
}

export default {
  command: 'ban',
  aliases: ['unban', 'banlist'],
  category: 'owner',
  description: 'Ban or unban users from interacting with the bot, or list banned users.',
  usage: 'ban [del|list] <@user|reply|number>',

  async execute({ sock, m, from, args, command, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const list = loadBans();
    let action = (args[0] || '').toLowerCase();
    let targetArgs = args.slice(1);

    if (command === 'unban') {
      action = 'del';
      targetArgs = args;
    } else if (command === 'banlist' || action === 'list') {
      if (list.length === 0) {
        return sock.sendMessage(from, { text: 'No banned users.' }, { quoted: m });
      }
      const lines = [`*Banned Users (${list.length})*`, '', ...list.map((u, i) => `${i + 1}. +${u}`)];
      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    } else if (action !== 'del' && action !== 'remove') {
      action = 'add';
      targetArgs = args;
    }

    const digits = resolveTargetDigits(m, targetArgs);
    if (digits.length < 7) {
      return sock.sendMessage(
        from,
        { text: `Mention, reply to a user, or enter a phone number.\nUsage: ${prefix}ban 255712345678 | ${prefix}unban 255712345678` },
        { quoted: m, rawFont: true }
      );
    }

    const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
    if (action === 'add' && ownerDigits && digits === ownerDigits) {
      return sock.sendMessage(from, { text: 'Cannot ban the bot owner.' }, { quoted: m });
    }

    const targetJid = `${digits}@s.whatsapp.net`;

    if (action === 'del' || action === 'remove') {
      if (!list.includes(digits)) {
        return sock.sendMessage(from, { text: `+${digits} is not in the ban list.` }, { quoted: m, rawFont: true });
      }
      saveBans(list.filter((d) => d !== digits));
      await sock.updateBlockStatus(targetJid, 'unblock').catch(() => {});
      return sock.sendMessage(from, { text: `Unbanned and unblocked +${digits}.` }, { quoted: m, rawFont: true });
    }

    if (list.includes(digits)) {
      return sock.sendMessage(from, { text: `+${digits} is already banned.` }, { quoted: m, rawFont: true });
    }

    saveBans([...list, digits]);
    await sock.updateBlockStatus(targetJid, 'block').catch(() => {});
    return sock.sendMessage(from, { text: `Banned and blocked +${digits}.` }, { quoted: m, rawFont: true });
  }
};
