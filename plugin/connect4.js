import fs from 'fs';
import path from 'path';

const C4_FILE = path.resolve(process.cwd(), 'games_c4.json');
const SCORE_FILE = path.resolve(process.cwd(), 'game_scores.json');

const ROWS = 6;
const COLS = 7;

function loadC4() {
  try {
    if (!fs.existsSync(C4_FILE)) return {};
    return JSON.parse(fs.readFileSync(C4_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveC4(data) {
  fs.writeFileSync(C4_FILE, JSON.stringify(data, null, 2), 'utf8');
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
    entry.points += 25;
  } else if (result === 'draw') {
    entry.draws += 1;
    entry.points += 5;
  } else {
    entry.losses += 1;
  }
  scores[jid] = entry;
  fs.writeFileSync(SCORE_FILE, JSON.stringify(scores, null, 2), 'utf8');
}

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(''));
}

function dropDisc(board, col, disc) {
  for (let r = ROWS - 1; r >= 0; r -= 1) {
    if (!board[r][col]) {
      board[r][col] = disc;
      return r;
    }
  }
  return -1;
}

function checkC4Winner(board) {
  const dirs = [
    [0, 1], [1, 0], [1, 1], [1, -1]
  ];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const p = board[r][c];
      if (!p) continue;
      for (const [dr, dc] of dirs) {
        let count = 1;
        for (let k = 1; k < 4; k += 1) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== p) break;
          count += 1;
        }
        if (count === 4) return p;
      }
    }
  }
  return board[0].every(Boolean) ? 'DRAW' : null;
}

function renderC4(board) {
  const header = '1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣';
  const rows = board.map((row) =>
    row.map((cell) => (cell === 'R' ? '🔴' : cell === 'Y' ? '🟡' : '⚪')).join('')
  );
  return [header, ...rows].join('\n');
}

function pickBotColumn(board) {
  const validCols = [];
  for (let c = 0; c < COLS; c += 1) {
    if (!board[0][c]) validCols.push(c);
  }
  for (const col of validCols) {
    const copy = board.map((r) => [...r]);
    dropDisc(copy, col, 'Y');
    if (checkC4Winner(copy) === 'Y') return col;
  }
  for (const col of validCols) {
    const copy = board.map((r) => [...r]);
    dropDisc(copy, col, 'R');
    if (checkC4Winner(copy) === 'R') return col;
  }
  if (validCols.includes(3)) return 3;
  return validCols[Math.floor(Math.random() * validCols.length)];
}

export default {
  command: 'connect4',
  aliases: ['c4'],
  category: 'games+fun',
  description: 'Play Connect 4 against a friend or the bot.',
  usage: 'connect4 [@user | 1-7]',

  async execute({ sock, m, from, sender, args, prefix }) {
    const games = loadC4();
    let game = games[from];

    const colNum = Number(args[0]);
    if (game && Number.isInteger(colNum) && colNum >= 1 && colNum <= 7) {
      const col = colNum - 1;
      const expectedJid = game.turn === 'R' ? game.playerR : game.playerY;

      if (expectedJid !== 'BOT' && sender !== expectedJid) {
        return sock.sendMessage(
          from,
          { text: `Wait for @${expectedJid.split('@')[0]}'s turn!`, mentions: [expectedJid] },
          { quoted: m, rawFont: true }
        );
      }

      if (dropDisc(game.board, col, game.turn) === -1) {
        return sock.sendMessage(from, { text: `Column ${colNum} is full. Choose another column (1-7).` }, { quoted: m });
      }

      let outcome = checkC4Winner(game.board);

      if (!outcome && game.playerY === 'BOT') {
        const botCol = pickBotColumn(game.board);
        if (botCol !== undefined) {
          dropDisc(game.board, botCol, 'Y');
          outcome = checkC4Winner(game.board);
        }
      } else if (!outcome) {
        game.turn = game.turn === 'R' ? 'Y' : 'R';
      }

      const boardText = renderC4(game.board);

      if (outcome) {
        delete games[from];
        saveC4(games);

        if (outcome === 'DRAW') {
          addScore(game.playerR, 'draw');
          if (game.playerY !== 'BOT') addScore(game.playerY, 'draw');
          return sock.sendMessage(
            from,
            { text: `*Connect 4 Draw!*\n\n${boardText}\n\n+5 points each.` },
            { quoted: m, rawFont: true }
          );
        }

        const winnerJid = outcome === 'R' ? game.playerR : game.playerY;
        const loserJid = outcome === 'R' ? game.playerY : game.playerR;
        if (winnerJid !== 'BOT') addScore(winnerJid, 'win');
        if (loserJid !== 'BOT') addScore(loserJid, 'loss');

        const winLabel = winnerJid === 'BOT' ? 'Bot (🟡)' : `@${winnerJid.split('@')[0]} (${outcome === 'R' ? '🔴' : '🟡'})`;
        return sock.sendMessage(
          from,
          {
            text: `*Connect 4 Winner: ${winLabel}!*\n\n${boardText}${winnerJid !== 'BOT' ? '\n\n+25 points awarded!' : ''}`,
            mentions: winnerJid === 'BOT' ? [] : [winnerJid]
          },
          { quoted: m, rawFont: true }
        );
      }

      games[from] = game;
      saveC4(games);
      const nextJid = game.turn === 'R' ? game.playerR : game.playerY;
      const nextTag = nextJid === 'BOT' ? 'Bot' : `@${nextJid.split('@')[0]}`;
      return sock.sendMessage(
        from,
        {
          text: `*Connect 4*\n\n${boardText}\n\nTurn: ${nextTag} (${game.turn === 'R' ? '🔴' : '🟡'})\nDrop: ${prefix}connect4 <1-7>`,
          mentions: nextJid === 'BOT' ? [] : [nextJid]
        },
        { quoted: m, rawFont: true }
      );
    }

    if (game && !args[0]) {
      const nextJid = game.turn === 'R' ? game.playerR : game.playerY;
      return sock.sendMessage(
        from,
        {
          text: `*Connect 4 In Progress*\n\n${renderC4(game.board)}\n\nDrop: ${prefix}connect4 <1-7> or ${prefix}resetc4`,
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
      return sock.sendMessage(from, { text: 'Mention another user or run .connect4 alone to play vs Bot.' }, { quoted: m });
    }

    game = {
      playerR: sender,
      playerY: opponent,
      turn: 'R',
      board: createBoard()
    };
    games[from] = game;
    saveC4(games);

    const oppLabel = opponent === 'BOT' ? 'Bot (🟡)' : `@${opponent.split('@')[0]} (🟡)`;
    const mentions = opponent === 'BOT' ? [sender] : [sender, opponent];
    return sock.sendMessage(
      from,
      {
        text: `*Connect 4 Started!*\n🔴 @${sender.split('@')[0]} vs ${oppLabel}\n\n${renderC4(game.board)}\n\nTurn: @${sender.split('@')[0]} (🔴)\nDrop: ${prefix}connect4 <1-7>`,
        mentions
      },
      { quoted: m, rawFont: true }
    );
  }
};
