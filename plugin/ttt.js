import fs from 'fs';
import path from 'path';

const TTT_FILE = path.resolve(process.cwd(), 'games_ttt.json');
const SCORE_FILE = path.resolve(process.cwd(), 'game_scores.json');

function loadGames() {
  try {
    if (!fs.existsSync(TTT_FILE)) return {};
    return JSON.parse(fs.readFileSync(TTT_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveGames(data) {
  fs.writeFileSync(TTT_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function addScore(jid, result) {
  let scores = {};
  try {
    if (fs.existsSync(SCORE_FILE)) {
      scores = JSON.parse(fs.readFileSync(SCORE_FILE, 'utf8')) || {};
    }
  } catch {
    scores = {};
  }
  const entry = scores[jid] || { wins: 0, losses: 0, draws: 0, points: 0, games: 0 };
  entry.games += 1;
  if (result === 'win') {
    entry.wins += 1;
    entry.points += 20;
  } else if (result === 'draw') {
    entry.draws += 1;
    entry.points += 5;
  } else {
    entry.losses += 1;
  }
  scores[jid] = entry;
  fs.writeFileSync(SCORE_FILE, JSON.stringify(scores, null, 2), 'utf8');
}

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

function checkWinner(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every(Boolean) ? 'DRAW' : null;
}

function renderBoard(board) {
  const nums = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
  const cell = (i) => (board[i] === 'X' ? '❌' : board[i] === 'O' ? '⭕' : nums[i]);
  return [
    `${cell(0)}${cell(1)}${cell(2)}`,
    `${cell(3)}${cell(4)}${cell(5)}`,
    `${cell(6)}${cell(7)}${cell(8)}`
  ].join('\n');
}

function pickBotMove(board) {
  const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 'O';
    if (checkWinner(copy) === 'O') return idx;
  }
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 'X';
    if (checkWinner(copy) === 'X') return idx;
  }
  if (board[4] === '') return 4;
  return empty[Math.floor(Math.random() * empty.length)];
}

export default {
  command: 'ttt',
  aliases: ['tictactoe', 'xo'],
  category: 'games+fun',
  description: 'Play Tic-Tac-Toe against a friend or the bot.',
  usage: 'ttt [@user | 1-9]',

  async execute({ sock, m, from, sender, args, prefix }) {
    const games = loadGames();
    let game = games[from];

    const moveNum = Number(args[0]);
    if (game && Number.isInteger(moveNum) && moveNum >= 1 && moveNum <= 9) {
      const idx = moveNum - 1;
      const expectedJid = game.turn === 'X' ? game.playerX : game.playerO;

      if (expectedJid !== 'BOT' && sender !== expectedJid) {
        return sock.sendMessage(
          from,
          { text: `Wait for @${expectedJid.split('@')[0]}'s turn!`, mentions: [expectedJid] },
          { quoted: m, rawFont: true }
        );
      }

      if (game.board[idx]) {
        return sock.sendMessage(from, { text: 'That cell is already taken. Pick another number (1-9).' }, { quoted: m });
      }

      game.board[idx] = game.turn;
      let outcome = checkWinner(game.board);

      if (!outcome && game.playerO === 'BOT') {
        const botIdx = pickBotMove(game.board);
        if (botIdx !== undefined) {
          game.board[botIdx] = 'O';
          outcome = checkWinner(game.board);
        }
      } else if (!outcome) {
        game.turn = game.turn === 'X' ? 'O' : 'X';
      }

      const boardView = renderBoard(game.board);

      if (outcome) {
        delete games[from];
        saveGames(games);

        if (outcome === 'DRAW') {
          addScore(game.playerX, 'draw');
          if (game.playerO !== 'BOT') addScore(game.playerO, 'draw');
          return sock.sendMessage(
            from,
            { text: `*Tic-Tac-Toe Draw!*\n\n${boardView}\n\n+5 points each.` },
            { quoted: m, rawFont: true }
          );
        }

        const winnerJid = outcome === 'X' ? game.playerX : game.playerO;
        const loserJid = outcome === 'X' ? game.playerO : game.playerX;
        if (winnerJid !== 'BOT') addScore(winnerJid, 'win');
        if (loserJid !== 'BOT') addScore(loserJid, 'loss');

        const winLabel = winnerJid === 'BOT' ? 'Bot (⭕)' : `@${winnerJid.split('@')[0]} (${outcome === 'X' ? '❌' : '⭕'})`;
        const mentions = winnerJid === 'BOT' ? [] : [winnerJid];
        return sock.sendMessage(
          from,
          {
            text: `*Tic-Tac-Toe Winner: ${winLabel}!*\n\n${boardView}${winnerJid !== 'BOT' ? '\n\n+20 points awarded!' : ''}`,
            mentions
          },
          { quoted: m, rawFont: true }
        );
      }

      games[from] = game;
      saveGames(games);
      const nextJid = game.turn === 'X' ? game.playerX : game.playerO;
      const nextTag = nextJid === 'BOT' ? 'Bot' : `@${nextJid.split('@')[0]}`;
      return sock.sendMessage(
        from,
        {
          text: `*Tic-Tac-Toe*\n\n${boardView}\n\nTurn: ${nextTag} (${game.turn === 'X' ? '❌' : '⭕'})\nPlay: ${prefix}ttt <1-9>`,
          mentions: nextJid === 'BOT' ? [] : [nextJid]
        },
        { quoted: m, rawFont: true }
      );
    }

    if (game && !args[0]) {
      const nextJid = game.turn === 'X' ? game.playerX : game.playerO;
      return sock.sendMessage(
        from,
        {
          text: `*Tic-Tac-Toe In Progress*\n\n${renderBoard(game.board)}\n\nPlay: ${prefix}ttt <1-9> or ${prefix}resetttt`,
          mentions: nextJid === 'BOT' ? [] : [nextJid]
        },
        { quoted: m, rawFont: true }
      );
    }

    const ctx = m.message?.extendedTextMessage?.contextInfo;
    const opponent =
      ctx?.participant ||
      (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid[0]) ||
      'BOT';

    if (opponent === sender) {
      return sock.sendMessage(from, { text: 'You cannot challenge yourself. Mention someone or run .ttt alone to play vs Bot.' }, { quoted: m });
    }

    game = {
      playerX: sender,
      playerO: opponent,
      turn: 'X',
      board: Array(9).fill('')
    };
    games[from] = game;
    saveGames(games);

    const oppLabel = opponent === 'BOT' ? 'Bot (⭕)' : `@${opponent.split('@')[0]} (⭕)`;
    const mentions = opponent === 'BOT' ? [sender] : [sender, opponent];
    return sock.sendMessage(
      from,
      {
        text: `*Tic-Tac-Toe Started!*\n❌ @${sender.split('@')[0]} vs ${oppLabel}\n\n${renderBoard(game.board)}\n\nTurn: @${sender.split('@')[0]} (❌)\nUse ${prefix}ttt <1-9>`,
        mentions
      },
      { quoted: m, rawFont: true }
    );
  }
};
