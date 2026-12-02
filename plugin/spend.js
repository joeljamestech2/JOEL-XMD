import fs from 'fs';
import path from 'path';

const ECO_FILE = path.resolve(process.cwd(), 'economy.json');

const SHOP_ITEMS = [
  { id: 'coffee', name: 'Espresso Boost', price: 150 },
  { id: 'shield', name: 'Vault Shield', price: 750 },
  { id: 'trophy', name: 'Gold Trophy', price: 2500 },
  { id: 'car', name: 'Cyber Coupe', price: 10000 },
  { id: 'mansion', name: 'Skyline Penthouse', price: 50000 }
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
  command: 'spend',
  aliases: ['shop', 'buy'],
  category: 'economy',
  description: 'View shop items or spend wallet coins on items or a custom purchase.',
  usage: 'spend <item_id|amount> [note]',

  async execute({ sock, m, from, sender, args, prefix }) {
    const data = loadEco();
    const key = (m?.key?.participantAlt || m?.key?.remoteJidAlt || sender || '').split(':')[0].split('@')[0] || 'unknown';
    if (!data[key]) {
      data[key] = { wallet: 500, bank: 0, streak: 0, lastDaily: 0, lastEarn: 0, items: [], name: m.pushName || key };
    }

    const user = data[key];
    user.name = m.pushName || user.name || key;
    const target = (args[0] || '').toLowerCase();

    if (!target || target === 'list' || target === 'shop') {
      const lines = [
        `*JOEL-XMD Shop & Spend*`,
        `Your Wallet: $${(user.wallet || 0).toLocaleString()}`,
        '',
        ...SHOP_ITEMS.map((item) => `• *${item.id}* — ${item.name} ($${item.price.toLocaleString()})`),
        '',
        `Buy item: ${prefix}spend <item_id>`,
        `Custom spend: ${prefix}spend <amount> [reason]`
      ];
      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    }

    const shopItem = SHOP_ITEMS.find((i) => i.id === target);
    if (shopItem) {
      if ((user.wallet || 0) < shopItem.price) {
        return sock.sendMessage(
          from,
          { text: `Insufficient wallet funds for *${shopItem.name}* ($${shopItem.price.toLocaleString()}).` },
          { quoted: m, rawFont: true }
        );
      }
      user.wallet -= shopItem.price;
      user.items = Array.isArray(user.items) ? [...user.items, shopItem.name] : [shopItem.name];
      saveEco(data);
      return sock.sendMessage(
        from,
        {
          text: `Purchased *${shopItem.name}* for $${shopItem.price.toLocaleString()}!\nRemaining Wallet: $${user.wallet.toLocaleString()}`
        },
        { quoted: m, rawFont: true }
      );
    }

    const amount = Math.floor(Number(target));
    if (!Number.isFinite(amount) || amount <= 0) {
      return sock.sendMessage(
        from,
        { text: `Unknown item or invalid amount.\nUsage: ${prefix}spend coffee | ${prefix}spend 200 dinner` },
        { quoted: m }
      );
    }

    if ((user.wallet || 0) < amount) {
      return sock.sendMessage(
        from,
        { text: `Insufficient wallet balance ($${(user.wallet || 0).toLocaleString()}).` },
        { quoted: m, rawFont: true }
      );
    }

    const reason = args.slice(1).join(' ').trim() || 'miscellaneous expense';
    user.wallet -= amount;
    saveEco(data);

    return sock.sendMessage(
      from,
      { text: `Spent *$${amount.toLocaleString()}* on ${reason}.\nRemaining Wallet: $${user.wallet.toLocaleString()}` },
      { quoted: m, rawFont: true }
    );
  }
};
