import fs from 'fs';
import path from 'path';

const ECO_FILE = path.resolve(process.cwd(), 'economy.json');

function loadEco() {
  try {
    if (!fs.existsSync(ECO_FILE)) return {};
    return JSON.parse(fs.readFileSync(ECO_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveEco(data) {
  fs.writeFileSync(ECO_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function resolveTarget(m, args, sender) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant.split(':')[0].split('@')[0];
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0].split(':')[0].split('@')[0];
  }
  const phone = (args.join('') || '').replace(/\D/g, '');
  if (phone.length >= 7) return phone;
  const fallback = m?.key?.participantAlt || m?.key?.remoteJidAlt || sender || '';
  return fallback.split(':')[0].split('@')[0] || 'unknown';
}

export default {
  command: 'balance',
  aliases: ['bal', 'wallet', 'bank'],
  category: 'economy',
  description: 'Check wallet, bank balance, and net worth for yourself or another user.',
  usage: 'balance [@user|reply|number]',

  async execute({ sock, m, from, sender, args }) {
    const data = loadEco();
    const key = resolveTarget(m, args, sender);
    const selfKey = (m?.key?.participantAlt || m?.key?.remoteJidAlt || sender || '').split(':')[0].split('@')[0];

    if (!data[key]) {
      data[key] = {
        wallet: 500,
        bank: 0,
        streak: 0,
        lastDaily: 0,
        lastEarn: 0,
        items: [],
        name: key === selfKey ? (m.pushName || key) : key
      };
      saveEco(data);
    }

    const user = data[key];
    const netWorth = (user.wallet || 0) + (user.bank || 0);
    const label = key === selfKey ? (m.pushName || user.name || key) : (user.name || `+${key}`);

    return sock.sendMessage(
      from,
      {
        text: [
          `*Balance — ${label}*`,
          `Wallet: $${(user.wallet || 0).toLocaleString()}`,
          `Bank: $${(user.bank || 0).toLocaleString()}`,
          `Net Worth: $${netWorth.toLocaleString()}`
        ].join('\n')
      },
      { quoted: m, rawFont: true }
    );
  }
};
