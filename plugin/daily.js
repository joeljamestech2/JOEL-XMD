import fs from 'fs';
import path from 'path';

const ECO_FILE = path.resolve(process.cwd(), 'economy.json');
const DAY_MS = 24 * 60 * 60 * 1000;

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

function formatRemaining(ms) {
  const sec = Math.ceil(ms / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}h ${m}m ${s}s`;
}

export default {
  command: 'daily',
  aliases: ['claim'],
  category: 'economy',
  description: 'Claim your daily coin reward with a consecutive day streak bonus.',
  usage: 'daily',

  async execute({ sock, m, from, sender }) {
    const data = loadEco();
    const key = (m?.key?.participantAlt || m?.key?.remoteJidAlt || sender || '').split(':')[0].split('@')[0] || 'unknown';
    if (!data[key]) {
      data[key] = { wallet: 500, bank: 0, streak: 0, lastDaily: 0, lastEarn: 0, items: [], name: m.pushName || key };
    }

    const user = data[key];
    user.name = m.pushName || user.name || key;
    const now = Date.now();
    const elapsed = now - (user.lastDaily || 0);

    if (elapsed < DAY_MS) {
      return sock.sendMessage(
        from,
        { text: `You already claimed your daily reward.\nNext claim in: *${formatRemaining(DAY_MS - elapsed)}*` },
        { quoted: m }
      );
    }

    const withinStreak = elapsed < DAY_MS * 2 && user.lastDaily > 0;
    user.streak = withinStreak ? (user.streak || 0) + 1 : 1;
    const bonus = Math.min((user.streak - 1) * 150, 1500);
    const reward = 1000 + bonus;

    user.wallet = (user.wallet || 0) + reward;
    user.lastDaily = now;
    saveEco(data);

    return sock.sendMessage(
      from,
      {
        text: [
          `*Daily Reward Claimed!*`,
          `Base: $1,000`,
          `Streak Bonus (${user.streak}d): +$${bonus.toLocaleString()}`,
          `Total Added: +$${reward.toLocaleString()}`,
          `New Wallet: $${user.wallet.toLocaleString()}`
        ].join('\n')
      },
      { quoted: m, rawFont: true }
    );
  }
};
