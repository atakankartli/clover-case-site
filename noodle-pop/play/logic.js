// Cube Logic — Kanoodle-style puzzle core. Pure logic, runs in browser and node.
// Landscape orientation: the classic 11x5 tray, wide side toward the player.
// COLS/ROWS/N/MASK/POOL move with the board shape — see setShape().
let COLS = 11, ROWS = 5, N = COLS * ROWS;
let MASK = null; // null = plain rectangle; else 1 = cell is outside the board

// 12 pieces, 55 balls total (1×3, 3×4, 8×5) — exactly fills the 11×5 tray.
const PIECES = [
  { id: 'A', name: 'V3', color: '#f5e6c8', cells: [[0, 0], [1, 0], [0, 1]] },
  { id: 'B', name: 'O4', color: '#8a9bb8', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'C', name: 'L4', color: '#38bdf8', cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  { id: 'D', name: 'S4', color: '#d946ef', cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { id: 'E', name: 'L5', color: '#2f56d6', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]] },
  { id: 'F', name: 'N5', color: '#f9a8d4', cells: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1]] },
  { id: 'G', name: 'P5', color: '#e11d2e', cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]] },
  { id: 'H', name: 'U5', color: '#facc15', cells: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  { id: 'I', name: 'Z5', color: '#16a34a', cells: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]] },
  { id: 'J', name: 'W5', color: '#a78bfa', cells: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]] },
  { id: 'K', name: 'Y5', color: '#fb923c', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1]] },
  { id: 'L', name: 'V5', color: '#a3e635', cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
];

// The four pentominoes the classic tray leaves out. They only enter the pool on
// the shaped boards (book two) — the 11x5 case stays the 12-piece toy it ships as.
// X5 in particular is the hardest ball in the game: every neighbour is a corner.
const EXTRA = [
  { id: 'M', name: 'I5', color: '#14b8a6', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
  { id: 'N', name: 'T5', color: '#9f1239', cells: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]] },
  { id: 'O', name: 'F5', color: '#92400e', cells: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]] },
  { id: 'P', name: 'X5', color: '#6ee7b7', cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
];
const ALL_PIECES = PIECES.concat(EXTRA);
let POOL = PIECES; // the pieces this board may draw from

function normalize(cells) {
  const mx = Math.min(...cells.map(c => c[0]));
  const my = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

function rotated(cells) { return normalize(cells.map(([x, y]) => [-y, x])); }
function flipped(cells) { return normalize(cells.map(([x, y]) => [-x, y])); }

function orientationsOf(cells) {
  const seen = new Set(), out = [];
  let cur = cells;
  for (let f = 0; f < 2; f++) {
    for (let r = 0; r < 4; r++) {
      const norm = normalize(cur);
      const key = norm.map(c => c.join(',')).join(';');
      if (!seen.has(key)) { seen.add(key); out.push(norm); }
      cur = rotated(cur);
    }
    cur = flipped(cur);
  }
  return out;
}
for (const p of ALL_PIECES) p.orients = orientationsOf(p.cells);

// ---------- board shapes ----------
// A shape is a list of row widths, each centered in COLS; everything outside is
// masked off and starts the board pre-filled, so the solver, the region prune,
// the drop test and "board full = win" all work unchanged. No shape uses the
// whole pool: the solver picks the subset that exactly covers it, and the tray
// shows only those pieces.
const BOARDS = {
  classic:  { cols: 11, rows: 5, widths: null, extra: false },                  // 55 cells, all 12 pieces
  tri5:     { cols: 11, rows: 5, widths: [3, 5, 7, 9, 11], extra: true },       // 35 cells — sculpted Triangle Prism box!
  hex5:     { cols: 11, rows: 5, widths: [7, 9, 11, 9, 7], extra: true },       // 43 cells — sculpted Hexagon Jewel box!
  heart5:   { cols: 11, rows: 5, rowsMask: [                                    // 40 cells — sculpted Sweetheart box!
    '.####.####.',
    '###########',
    '.#########.',
    '..#######..',
    '...#####...',
  ], extra: true },
  triangle: { cols: 11, rows: 7, widths: [11, 9, 9, 7, 7, 5, 3], extra: true }, // 51 cells
  hexagon:  { cols: 11, rows: 7, widths: [5, 7, 9, 11, 9, 7, 5], extra: true }, // 53 cells
};
let shape = 'classic';
function setShape(id) {
  const b = BOARDS[id] ? id : 'classic';
  const { cols, rows, widths, rowsMask, extra } = BOARDS[b];
  shape = b; COLS = cols; ROWS = rows; N = COLS * ROWS;
  POOL = extra ? ALL_PIECES : PIECES;
  MASK = null;
  if (rowsMask) {
    MASK = new Uint8Array(N).fill(1);
    rowsMask.forEach((str, y) => {
      for (let x = 0; x < COLS; x++) if (str[x] === '#') MASK[y * COLS + x] = 0;
    });
  } else if (widths) {
    MASK = new Uint8Array(N).fill(1);
    widths.forEach((w, y) => {
      const x0 = (COLS - w) >> 1;
      for (let x = x0; x < x0 + w; x++) MASK[y * COLS + x] = 0;
    });
  }
}
// an empty board for the CURRENT shape: masked cells start filled and stay filled
function blankBoard() {
  const b = new Array(N).fill(null);
  if (MASK) for (let i = 0; i < N; i++) if (MASK[i]) b[i] = '#';
  return b;
}
// book one is the classic case; book two changes the board under you
const shapeFor = n => (n <= 20 ? 'classic' : n <= 30 ? 'triangle' : 'hexagon');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = (rng() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function canPlace(board, cells, ox, oy) {
  for (const [cx, cy] of cells) {
    const x = ox + cx, y = oy + cy;
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS || board[y * COLS + x]) return false;
  }
  return true;
}

function setCells(board, cells, ox, oy, val) {
  for (const [cx, cy] of cells) board[(oy + cy) * COLS + ox + cx] = val;
}

// Subset-sum of remaining piece sizes: can[s] = 1 if some subset totals s.
function achievableSums(remaining) {
  const can = new Uint8Array(N + 1);
  can[0] = 1;
  for (const p of remaining) {
    const s = p.cells.length;
    for (let i = N; i >= s; i--) if (can[i - s]) can[i] = 1;
  }
  return can;
}

// Prune: every connected empty region must have a size some subset of the
// remaining pieces can total, or the branch is dead.
function regionsOk(board, can) {
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (board[i] || seen[i]) continue;
    let size = 0;
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const c = stack.pop();
      size++;
      const x = c % COLS, y = (c - x) / COLS;
      if (x > 0 && !board[c - 1] && !seen[c - 1]) { seen[c - 1] = 1; stack.push(c - 1); }
      if (x < COLS - 1 && !board[c + 1] && !seen[c + 1]) { seen[c + 1] = 1; stack.push(c + 1); }
      if (y > 0 && !board[c - COLS] && !seen[c - COLS]) { seen[c - COLS] = 1; stack.push(c - COLS); }
      if (y < ROWS - 1 && !board[c + COLS] && !seen[c + COLS]) { seen[c + COLS] = 1; stack.push(c + COLS); }
    }
    if (!can[size]) return false;
  }
  return true;
}

// Backtracking fill: always target the first empty cell, try every unused
// piece/orientation that covers it, prune unfillable regions. Larger pieces
// first (random order within a size) — they fail fast and prune hard.
function solveFrom(board, remaining, rng, budget) {
  const idx = board.indexOf(null);
  if (idx === -1) return [];
  if (--budget.nodes <= 0) return null;
  if (!regionsOk(board, achievableSums(remaining))) return null;
  const x = idx % COLS, y = (idx - x) / COLS;
  const order = shuffled(remaining, rng).sort((a, b) => b.cells.length - a.cells.length);
  for (const p of order) {
    for (const cells of shuffled(p.orients, rng)) {
      for (const [cx, cy] of cells) {
        if (budget.nodes <= 0) return null;
        const ox = x - cx, oy = y - cy;
        if (!canPlace(board, cells, ox, oy)) continue;
        setCells(board, cells, ox, oy, p.id);
        const rest = solveFrom(board, remaining.filter(q => q !== p), rng, budget);
        if (rest) return [{ id: p.id, cells, ox, oy }, ...rest];
        setCells(board, cells, ox, oy, null);
      }
    }
  }
  return null;
}

// ---------- Noodle Pop's own booklet: 50 deterministic levels per difficulty (200) ----------
// Its own seed salt and curve, so no Noodle Pop level is a Clover Case level.
// Locked = pre-placed hint pieces, ramping DIFF -> DIFF_END over the 50 levels;
// the clock squeezes down to 75% over the second half.
const LEVELS_PER = 50;
const SHAPED_PER = 30;
const SHAPED_FREE = 3;
const isShaped = d => d === 'triangle' || d === 'hexagon' || d === 'heart';
const levelsIn = d => (isShaped(d) ? SHAPED_PER : LEVELS_PER);
const shapeForDiff = d => (d === 'triangle' ? 'tri5' : d === 'hexagon' ? 'hex5' : d === 'heart' ? 'heart5' : 'classic');
const DIFF      = { easy: 9, medium: 7, hard: 5, expert: 3, triangle: 4, hexagon: 5, heart: 4 };
const DIFF_END  = { easy: 5, medium: 2, hard: 1, expert: 1, triangle: 1, hexagon: 1, heart: 1 };
const DIFF_DEEP = DIFF_END;
// levels re-rolled for Clover uniqueness or to smooth observed player difficulty spikes
const RESEED = { 'expert:43': 1, 'easy:2': 25, 'easy:8': 1, 'easy:17': 1, 'easy:35': 1 };
function seedFor(d, n) { // FNV-1a — "medium 7" is the same puzzle on every device
  let h = 2166136261;
  const r = RESEED[`${d}:${n}`];
  for (const c of `noodlepop:${d}:${n}${r ? ':' + r : ''}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 1;
}
// A board with nothing pre-placed is not a level (every complete fill wins), so the floor is 1.
function lockedFor(d, n) {
  const total = levelsIn(d);
  n = Math.min(total, Math.max(1, n));
  return Math.max(1, Math.round(DIFF[d] + (DIFF_END[d] - DIFF[d]) * (n - 1) / (total - 1)));
}
function timeFor(d, n) { // clock budgeted by pieces you actually place (generous on Easy L1-L2, tighter pacing after)
  const total = levelsIn(d);
  const piecesCount = d === 'triangle' ? 7 : d === 'heart' ? 8 : d === 'hexagon' ? 9 : PIECES.length;
  const free = Math.max(2, piecesCount - lockedFor(d, n)), half = total / 2;
  if (d === 'easy' && n <= 2) return 150;
  const base = Math.min(480, Math.max(95, 30 + free * 28));
  return n > half ? Math.round(base * (1 - 0.25 * (n - half) / half)) : base;
}

// A puzzle = a random full solution with `lockedCount` pieces pre-placed.
// Solvable by construction; any complete fill wins. A search that blows the
// node budget restarts with a fresh random ordering, bounding worst-case time.
function newPuzzle(lockedCount, seed, shapeId = 'classic') {
  setShape(shapeId);
  const rng = mulberry32(seed);
  for (;;) {
    const board = blankBoard();
    const solution = solveFrom(board, POOL, rng, { nodes: 20000 });
    if (solution) {
      // a shaped board plays fewer pieces than the classic 12 — never lock them all
      const locked = shuffled(solution, rng).slice(0, Math.min(lockedCount, solution.length - 1));
      return { solution, locked };
    }
  }
}

if (typeof module !== 'undefined') {
  module.exports = { COLS, ROWS, N, PIECES, EXTRA, ALL_PIECES, normalize, rotated, flipped, canPlace, setCells, newPuzzle, mulberry32,
    LEVELS_PER, SHAPED_PER, SHAPED_FREE, isShaped, levelsIn, shapeForDiff, DIFF, DIFF_END, DIFF_DEEP, seedFor, lockedFor, timeFor,
    BOARDS, setShape, blankBoard, shapeFor, dims: () => ({ COLS, ROWS, N, shape }) };
}
