import fs from 'fs';
import path from 'path';

const WCG_FILE = path.resolve(process.cwd(), 'games_wcg.json');

export default {
  command: 'resetwcg',
  aliases: ['stopwcg', 'endwcg'],
  category: 'games+fun',
  description: 'Reset the active Word Chain Game in this chat.',
  usage: 'resetwcg',

  async execute({ sock, m, from, prefix }) {
    let games = {};
    try {
      if (fs.existsSync(WCG_FILE)) {
        games = JSON.parse(fs.readFileSync(WCG_FILE, 'utf8')) || {};
      }
    } catch {
      games = {};
    }

    if (!games[from]) {
      return sock.sendMessage(
        from,
        { text: `No active Word Chain Game here. Start one with ${prefix}wcg` },
        { quoted: m }
      );
    }

    const length = games[from].used?.length || 0;
    delete games[from];
    fs.writeFileSync(WCG_FILE, JSON.stringify(games, null, 2), 'utf8');
    return sock.sendMessage(
      from,
      { text: `Word Chain Game reset (final chain length: ${length} words).` },
      { quoted: m }
    );
  }
};
