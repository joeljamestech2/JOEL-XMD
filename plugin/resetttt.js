import fs from 'fs';
import path from 'path';

const TTT_FILE = path.resolve(process.cwd(), 'games_ttt.json');

export default {
  command: 'resetttt',
  aliases: ['stopttt', 'endttt'],
  category: 'games+fun',
  description: 'Reset the active Tic-Tac-Toe game in this chat.',
  usage: 'resetttt',

  async execute({ sock, m, from, prefix }) {
    let games = {};
    try {
      if (fs.existsSync(TTT_FILE)) {
        games = JSON.parse(fs.readFileSync(TTT_FILE, 'utf8')) || {};
      }
    } catch {
      games = {};
    }

    if (!games[from]) {
      return sock.sendMessage(
        from,
        { text: `No active Tic-Tac-Toe game in this chat. Start one with ${prefix}ttt` },
        { quoted: m }
      );
    }

    delete games[from];
    fs.writeFileSync(TTT_FILE, JSON.stringify(games, null, 2), 'utf8');
    return sock.sendMessage(from, { text: 'Tic-Tac-Toe game has been reset.' }, { quoted: m });
  }
};
