export const GAME_ID = "vier-op-een-rij";

export const COLS = 7;
export const ROWS = 6;
export const TURN_SECONDS = 25;

export const GameMsg = Object.freeze({
  MOVE: "move",
  STATE: "state",
  RESTART: "restart",
  LOG: "log",
  TIMEOUT: "timeout",
  INTENT: "intent",
  ACK: "ack",
  REJECT: "reject",
  RESYNC: "resync",
  CHECKPOINT: "checkpoint",
});

/**
 * Create an empty Connect-4 board (ROWS × COLS, null = empty).
 * @returns {(1|2|null)[][]}
 */
function createEmptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

/**
 * Pure Connect-4 rules (no networking).
 * @returns {{ board: (1|2|null)[][], turn: 1|2, status: 'playing'|'won'|'draw', winner: 1|2|null, lastMove: {row:number,col:number,player:1|2}|null }}
 */
export function createInitialState() {
  return {
    board: createEmptyBoard(),
    turn: /** @type {1|2} */ (1),
    status: /** @type {'playing'|'won'|'draw'} */ ("playing"),
    winner: /** @type {1|2|null} */ (null),
    lastMove: null,
  };
}

/**
 * @param {ReturnType<typeof createInitialState>} state
 */
export function cloneState(state) {
  return {
    board: state.board.map((row) => [...row]),
    turn: state.turn,
    status: state.status,
    winner: state.winner,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
  };
}

/**
 * Columns that still have space (not full).
 * @param {ReturnType<typeof createInitialState>} state
 * @returns {number[]}
 */
export function validColumns(state) {
  /** @type {number[]} */
  const cols = [];
  for (let c = 0; c < COLS; c++) {
    if (lowestEmptyRow(state.board, c) !== -1) cols.push(c);
  }
  return cols;
}

/**
 * Lowest empty row in a column (gravity), or -1 if full.
 * @param {(1|2|null)[][]} board
 * @param {number} col
 * @returns {number}
 */
export function lowestEmptyRow(board, col) {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === null) return r;
  }
  return -1;
}

/**
 * Find a winner on the board: horizontal, vertical, and both diagonals of length 4.
 * @param {(1|2|null)[][]} board
 * @returns {{ winner: 1|2, cells: [number,number][] } | null}
 */
export function findWinner(board) {
  /** @type {[number,number][]} */
  const directions = [
    [0, 1], // horizontal →
    [1, 0], // vertical ↓
    [1, 1], // diagonal ↘
    [1, -1], // diagonal ↙
  ];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const player = board[r][c];
      if (player === null) continue;

      for (const [dr, dc] of directions) {
        /** @type {[number,number][]} */
        const cells = [];
        let wins = true;

        for (let k = 0; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) {
            wins = false;
            break;
          }
          if (board[nr][nc] !== player) {
            wins = false;
            break;
          }
          cells.push([nr, nc]);
        }

        if (wins && cells.length === 4) {
          return { winner: /** @type {1|2} */ (player), cells };
        }
      }
    }
  }

  return null;
}

/**
 * Apply a drop to the board.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {number} col
 * @param {1|2} player
 * @returns {{ ok: true, state: ReturnType<typeof createInitialState>, row: number, col: number } | { ok: false, reason: string }}
 */
export function applyDrop(state, col, player) {
  if (state.status !== "playing") {
    return { ok: false, reason: "Spel is al afgelopen" };
  }
  if (player !== state.turn) {
    return { ok: false, reason: "Niet jouw beurt" };
  }
  if (!Number.isInteger(col) || col < 0 || col >= COLS) {
    return { ok: false, reason: "Ongeldige zet" };
  }

  const row = lowestEmptyRow(state.board, col);
  if (row === -1) {
    return { ok: false, reason: "Kolom is vol" };
  }

  const next = cloneState(state);
  next.board[row][col] = player;
  next.lastMove = { row, col, player };

  const win = findWinner(next.board);
  if (win) {
    next.status = "won";
    next.winner = /** @type {1|2} */ (win.winner);
    return { ok: true, state: next, row, col };
  }

  // Check draw: board full?
  const isFull = validColumns(next).length === 0;
  if (isFull) {
    next.status = "draw";
    next.winner = null;
    return { ok: true, state: next, row, col };
  }

  next.turn = player === 1 ? 2 : 1;
  return { ok: true, state: next, row, col };
}

/**
 * Timer expired: place a chip in a random valid column.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {1|2} player
 * @param {number} [col] host-chosen column (required for replay sync)
 * @param {() => number} [rng]
 */
export function applyTimeoutMove(state, player, col, rng = Math.random) {
  const valid = validColumns(state);
  if (!valid.length) {
    return { ok: false, reason: "Geen geldige kolommen" };
  }
  let chosen = col;
  if (!Number.isInteger(chosen) || !valid.includes(chosen)) {
    chosen = valid[Math.floor(rng() * valid.length)];
  }
  return applyDrop(state, chosen, player);
}

/**
 * AI bot: choose a column to play.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {1|2} aiPlayer
 * @param {'normal'|'smart'} [level]
 * @param {() => number} [rng]
 * @returns {number}
 */
export function chooseAiColumn(state, aiPlayer, level = "smart", rng = Math.random) {
  const valid = validColumns(state);
  if (!valid.length) return -1;

  if (level === "normal") {
    // Check for immediate win or block
    for (const col of valid) {
      const test = cloneState(state);
      const row = lowestEmptyRow(test.board, col);
      if (row !== -1) {
        test.board[row][col] = aiPlayer;
        if (findWinner(test.board)?.winner === aiPlayer) return col;
      }
    }

    const opponent = aiPlayer === 1 ? 2 : 1;
    for (const col of valid) {
      const test = cloneState(state);
      const row = lowestEmptyRow(test.board, col);
      if (row !== -1) {
        test.board[row][col] = opponent;
        if (findWinner(test.board)?.winner === opponent) return col;
      }
    }

    // Prefer center columns
    const centerCols = [3, 2, 4, 1, 5, 0, 6].filter((c) => valid.includes(c));
    return centerCols[0] ?? valid[Math.floor(rng() * valid.length)];
  }

  // Smart level: depth-4 alpha-beta minimax with heuristics
  let bestScore = -Infinity;
  /** @type {number} */
  let bestCol = valid[0];

  for (const col of valid) {
    const test = cloneState(state);
    const row = lowestEmptyRow(test.board, col);
    if (row === -1) continue;

    test.board[row][col] = aiPlayer;
    test.turn = aiPlayer === 1 ? 2 : 1;

    const score = minimax(test, 3, -Infinity, Infinity, false, aiPlayer);

    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
  }

  return bestCol;
}

/**
 * Minimax with alpha-beta pruning.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {number} depth
 * @param {number} alpha
 * @param {number} beta
 * @param {boolean} maximizing
 * @param {1|2} aiPlayer
 * @returns {number}
 */
function minimax(state, depth, alpha, beta, maximizing, aiPlayer) {
  const win = findWinner(state.board);
  if (win) {
    return win.winner === aiPlayer ? 10000 + depth : -10000 - depth;
  }
  if (depth === 0 || validColumns(state).length === 0) {
    return evaluateBoard(state.board, aiPlayer);
  }

  const valid = validColumns(state);

  if (maximizing) {
    let maxScore = -Infinity;
    for (const col of valid) {
      const test = cloneState(state);
      const row = lowestEmptyRow(test.board, col);
      if (row === -1) continue;

      test.board[row][col] = aiPlayer;
      test.turn = aiPlayer === 1 ? 2 : 1;

      const score = minimax(test, depth - 1, alpha, beta, false, aiPlayer);
      maxScore = Math.max(maxScore, score);
      alpha = Math.max(alpha, score);
      if (beta <= alpha) break;
    }
    return maxScore;
  } else {
    const opponent = aiPlayer === 1 ? 2 : 1;
    let minScore = Infinity;
    for (const col of valid) {
      const test = cloneState(state);
      const row = lowestEmptyRow(test.board, col);
      if (row === -1) continue;

      test.board[row][col] = opponent;
      test.turn = aiPlayer;

      const score = minimax(test, depth - 1, alpha, beta, true, aiPlayer);
      minScore = Math.min(minScore, score);
      beta = Math.min(beta, score);
      if (beta <= alpha) break;
    }
    return minScore;
  }
}

/**
 * Heuristic evaluation of the board for AI.
 * @param {(1|2|null)[][]} board
 * @param {1|2} aiPlayer
 * @returns {number}
 */
function evaluateBoard(board, aiPlayer) {
  let score = 0;
  const opponent = aiPlayer === 1 ? 2 : 1;

  // Center column preference
  const centerCol = Math.floor(COLS / 2);
  for (let r = 0; r < ROWS; r++) {
    if (board[r][centerCol] === aiPlayer) score += 3;
    if (board[r][centerCol] === opponent) score -= 3;
  }

  // Check all windows of 4 cells
  /** @type {[number,number][]} */
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of directions) {
        /** @type {(1|2|null)[]} */
        const window = [];
        let valid = true;

        for (let k = 0; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) {
            valid = false;
            break;
          }
          window.push(board[nr][nc]);
        }

        if (!valid) continue;

        const aiCount = window.filter((x) => x === aiPlayer).length;
        const oppCount = window.filter((x) => x === opponent).length;
        const emptyCount = window.filter((x) => x === null).length;

        if (aiCount > 0 && oppCount > 0) continue; // Mixed window, no value

        if (aiCount === 3 && emptyCount === 1) score += 50;
        else if (aiCount === 2 && emptyCount === 2) score += 10;
        else if (aiCount === 1 && emptyCount === 3) score += 1;

        if (oppCount === 3 && emptyCount === 1) score -= 80; // Urgent block
        else if (oppCount === 2 && emptyCount === 2) score -= 10;
      }
    }
  }

  return score;
}
