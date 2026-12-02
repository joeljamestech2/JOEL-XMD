import fs from 'fs';
import path from 'path';

const PREMIUM_FILE = path.resolve(process.cwd(), 'premium_users.json');

function loadPremium() {
  try {
    if (!fs.existsSync(PREMIUM_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(PREMIUM_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePremium(list) {
  fs.writeFileSync(PREMIUM_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function extractTargetDigits(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant.split(':')[0].split('@')[0];
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0].split(':')[0].split('@')[0];
  }
  const firstPhoneArg = args.find((a) => a.replace(/\D/g, '').length >= 7) || '';
  return firstPhoneArg.replace(/\D/g, '');
}

export default {
  command: 'addpremium',
  aliases: ['delpremium', 'premiumlist'],
  category: 'owner',
  description: 'Manage premium users with optional duration in days.',
  usage: 'addpremium <number|@user|reply> [days] | delpremium <number> | premiumlist',

  async execute({ sock, m, from, args, command, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const now = Date.now();
    const list = loadPremium().filter((entry) => !entry.expiresAt || entry.expiresAt > now);

    if (command === 'premiumlist' || args[0]?.toLowerCase() === 'list') {
      savePremium(list);
      if (list.length === 0) {
        return sock.sendMessage(from, { text: 'No active premium users.' }, { quoted: m });
      }
      const lines = [`*Premium Users (${list.length})*`, ''];
      list.forEach((entry, i) => {
        const exp = entry.expiresAt
          ? new Date(entry.expiresAt).toISOString().split('T')[0]
          : 'Lifetime';
        lines.push(`${i + 1}. +${entry.number} (Expires: ${exp})`);
      });
      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    }

    const digits = extractTargetDigits(m, args);
    if (digits.length < 7) {
      return sock.sendMessage(
        from,
        {
          text: `Provide a valid user mention, reply, or phone number.\nUsage: ${prefix}addpremium 255712345678 30`
        },
        { quoted: m, rawFont: true }
      );
    }

    if (command === 'delpremium' || args[0]?.toLowerCase() === 'del' || args[0]?.toLowerCase() === 'remove') {
      const next = list.filter((entry) => entry.number !== digits);
      if (next.length === list.length) {
        return sock.sendMessage(from, { text: `+${digits} is not in the premium list.` }, { quoted: m, rawFont: true });
      }
      savePremium(next);
      return sock.sendMessage(from, { text: `Removed +${digits} from premium users.` }, { quoted: m, rawFont: true });
    }

    const daysArg = args.find((a) => /^\d{1,4}$/.test(a) && a.length <= 4);
    const days = daysArg ? Number(daysArg) : 0;
    const expiresAt = days > 0 ? now + days * 86400000 : null;

    const filtered = list.filter((entry) => entry.number !== digits);
    filtered.push({
      number: digits,
      addedAt: now,
      expiresAt
    });
    savePremium(filtered);

    return sock.sendMessage(
      from,
      {
        text: `Added +${digits} as a premium user (${days > 0 ? `${days} day(s)` : 'Lifetime'}).`
      },
      { quoted: m, rawFont: true }
    );
  }
};
