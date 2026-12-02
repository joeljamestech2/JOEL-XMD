import fs from 'fs';
import path from 'path';

const SUDO_FILE = path.resolve(process.cwd(), 'sudo.json');

function readSudoList() {
  try {
    if (!fs.existsSync(SUDO_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(SUDO_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'string') : [];
  } catch {
    return [];
  }
}

function writeSudoList(list) {
  fs.writeFileSync(SUDO_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function resolveDigits(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) {
    return ctx.participant.split(':')[0].split('@')[0];
  }
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0].split(':')[0].split('@')[0];
  }
  return (args.join('') || '').replace(/\D/g, '');
}

export default {
  command: 'sudo',
  aliases: ['addsudo', 'delsudo', 'listsudo'],
  category: 'general',
  description: 'View sudo users or add/remove sudo numbers (owner only for edits).',
  usage: 'sudo [add|del] <number|@user|reply>',

  async execute({ sock, m, from, args, command, isOwner, config, prefix }) {
    const list = readSudoList();
    config.SUDO_NUMBERS = list;

    let action = (args[0] || '').toLowerCase();
    let targetArgs = args.slice(1);

    if (command === 'addsudo') {
      action = 'add';
      targetArgs = args;
    } else if (command === 'delsudo') {
      action = 'del';
      targetArgs = args;
    }

    if (action === 'add' || action === 'del' || action === 'remove') {
      if (!isOwner) {
        return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
      }

      const digits = resolveDigits(m, targetArgs);
      if (digits.length < 7) {
        return sock.sendMessage(
          from,
          { text: `Provide a valid phone number, mention, or reply.\nUsage: ${prefix}sudo ${action} 255712345678` },
          { quoted: m, rawFont: true }
        );
      }

      if (action === 'add') {
        if (list.includes(digits)) {
          return sock.sendMessage(from, { text: `${digits} is already a sudo user.` }, { quoted: m, rawFont: true });
        }
        const next = [...list, digits];
        writeSudoList(next);
        config.SUDO_NUMBERS = next;
        return sock.sendMessage(from, { text: `Added ${digits} to sudo list.` }, { quoted: m, rawFont: true });
      }

      if (!list.includes(digits)) {
        return sock.sendMessage(from, { text: `${digits} is not in the sudo list.` }, { quoted: m, rawFont: true });
      }
      const next = list.filter((n) => n !== digits);
      writeSudoList(next);
      config.SUDO_NUMBERS = next;
      return sock.sendMessage(from, { text: `Removed ${digits} from sudo list.` }, { quoted: m, rawFont: true });
    }

    const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
    const lines = [
      `*${config.BOT_NAME} Sudo List*`,
      `Owner: ${ownerDigits ? `+${ownerDigits}` : config.OWNER_NAME}`,
      ''
    ];

    if (list.length === 0) {
      lines.push('No extra sudo numbers added.');
    } else {
      list.forEach((num, idx) => {
        lines.push(`${idx + 1}. +${num}`);
      });
    }

    lines.push('', `Manage: ${prefix}sudo add <number> | ${prefix}sudo del <number>`);
    return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
  }
};
