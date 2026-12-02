import fs from 'fs';
import path from 'path';

const C4_FILE = path.resolve(process.cwd(), 'games_c4.json');

export default {
  command: 'resetc4',
  aliases: ['stopc4', 'endc4'],
  category: 'games+fun',
  description: 'Reset the active Connect 4 game in this chat.',
  usage: 'resetc4',

  async execute({ sock, m, from, prefix }) {
    let games = {};
    try {
      if (fs.existsSync(C4_FILE)) {
        games = JSON.parse(fs.readFileSync(C4_FILE, 'utf8')) || {};
      }
    } catch {
      games = {};
    }

    if (!games[from]) {
      return sock.sendMessage(
        from,
        { text: `No active Connect 4 game in this chat. Start one with ${prefix}connect4` },
        { quoted: m }
      );
    }

    delete games[from];
    fs.writeFileSync(C4_FILE, JSON.stringify(games, null, 2), 'utf8');
    return sock.sendMessage(from, { text: 'Connect 4 game has been reset.' }, { quoted: m });
  }
};
