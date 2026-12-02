import fs from 'fs';
import path from 'path';

const ECO_FILE = path.resolve(process.cwd(), 'economy.json');
const COOLDOWN_MS = 15 * 60 * 1000;

const JOBS = [
  'built a custom WhatsApp plugin',
  'mined rare digital gems',
  'fixed a broken server script',
  'delivered express packages',
  'designed a neon gaming logo',
  'traded collectibles at the market',
  'hosted a community tournament'
];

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

export default {
  command: 'earn',
  aliases: ['work', 'mine'],
  category: 'economy',
  description: 'Work or complete a gig to earn random coins (15-minute cooldown).',
  usage: 'earn',

  async execute({ sock, m, from, sender }) {
    const data = loadEco();
    const key = (m?.key?.participantAlt || m?.key?.remoteJidAlt || sender || '').split(':')[0].split('@')[0] || 'unknown';
    if (!data[key]) {
      data[key] = { wallet: 500, bank: 0, streak: 0, lastDaily: 0, lastEarn: 0, items: [], name: m.pushName || key };
    }

    const user = data[key];
    user.name = m.pushName || user.name || key;
    const now = Date.now();
    const elapsed = now - (user.lastEarn || 0);

    if (elapsed < COOLDOWN_MS) {
      const mins = Math.ceil((COOLDOWN_MS - elapsed) / 60000);
      return sock.sendMessage(
        from,
        { text: `Take a short break! You can earn again in *${mins} minute(s)*.` },
        { quoted: m }
      );
    }

    const amount = Math.floor(Math.random() * 501) + 150;
    const job = JOBS[Math.floor(Math.random() * JOBS.length)];
    user.wallet = (user.wallet || 0) + amount;
    user.lastEarn = now;
    saveEco(data);

    return sock.sendMessage(
      from,
      {
        text: `You ${job} and earned *+$${amount.toLocaleString()}*!\nWallet: $${user.wallet.toLocaleString()}`
      },
      { quoted: m, rawFont: true }
    );
  }
};
