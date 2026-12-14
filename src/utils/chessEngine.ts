export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionType = 'q' | 'r' | 'b' | 'n';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
}

export interface Square {
  r: number;
  c: number;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: Square;
  to: Square;
  piece: ChessPiece;
  captured?: ChessPiece;
  promotion?: PromotionType;
  isCastling?: 'K' | 'Q';
  isEnPassant?: boolean;
  san: string;
}

export type GameStatus =
  | 'playing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw_insufficient'
  | 'draw_fifty'
  | 'draw_repetition';

export interface MoveSnapshot {
  move: ChessMove;
  board: (ChessPiece | null)[][];
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: Square | null;
  halfmoveClock: number;
  fullmoveNumber: number;
  positionCounts: Record<string, number>;
  status: GameStatus;
  winner: PieceColor | null;
}

export interface ChessState {
  board: (ChessPiece | null)[][];
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: Square | null;
  halfmoveClock: number;
  fullmoveNumber: number;
  positionCounts: Record<string, number>;
  history: MoveSnapshot[];
  status: GameStatus;
  winner: PieceColor | null;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

function cloneBoard(
  board: (ChessPiece | null)[][],
): (ChessPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? {...cell} : null)));
}

function squareName(sq: Square): string {
  return `${FILES[sq.c]}${RANKS[sq.r]}`;
}

export function oppositeColor(color: PieceColor): PieceColor {
  return color === 'w' ? 'b' : 'w';
}

function hasLegalEnPassant(
  board: (ChessPiece | null)[][],
  turn: PieceColor,
  enPassant: Square | null,
): boolean {
  if (!enPassant) return false;
  const pawnRow = turn === 'w' ? enPassant.r + 1 : enPassant.r - 1;
  if (pawnRow < 0 || pawnRow >= 8) return false;
  const enemy = turn === 'w' ? 'b' : 'w';
  const capturedPawn = board[pawnRow][enPassant.c];
  if (!capturedPawn || capturedPawn.color !== enemy || capturedPawn.type !== 'p') {
    return false;
  }
  for (const dc of [-1, 1]) {
    const pc = enPassant.c + dc;
    if (pc < 0 || pc >= 8) continue;
    const p = board[pawnRow][pc];
    if (p && p.color === turn && p.type === 'p') {
      const next = board.map((row) => row.map((cell) => (cell ? {...cell} : null)));
      next[pawnRow][pc] = null;
      next[pawnRow][enPassant.c] = null;
      next[enPassant.r][enPassant.c] = {...p};
      const kingSq = (() => {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const cell = next[r][c];
            if (cell && cell.color === turn && cell.type === 'k') return {r, c};
          }
        }
        return null;
      })();
      if (kingSq && !isSquareAttacked(next, kingSq, enemy)) {
        return true;
      }
    }
  }
  return false;
}

function getPositionKey(
  board: (ChessPiece | null)[][],
  turn: PieceColor,
  castling: CastlingRights,
  enPassant: Square | null,
): string {
  const rows = board
    .map((row) =>
      row
        .map((cell) => (cell ? `${cell.color}${cell.type}` : '.'))
        .join(''),
    )
    .join('/');
  const cast = `${castling.wK ? 'K' : ''}${castling.wQ ? 'Q' : ''}${castling.bK ? 'k' : ''}${castling.bQ ? 'q' : ''}`;
  const ep =
    enPassant && hasLegalEnPassant(board, turn, enPassant)
      ? `${enPassant.r}${enPassant.c}`
      : '-';
  return `${rows}|${turn}|${cast}|${ep}`;
}

export function createInitialChessState(): ChessState {
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: (ChessPiece | null)[][] = Array.from({length: 8}, () =>
    Array.from({length: 8}, () => null),
  );

  for (let c = 0; c < 8; c++) {
    board[0][c] = {color: 'b', type: backRank[c]};
    board[1][c] = {color: 'b', type: 'p'};
    board[6][c] = {color: 'w', type: 'p'};
    board[7][c] = {color: 'w', type: backRank[c]};
  }

  const castling: CastlingRights = {wK: true, wQ: true, bK: true, bQ: true};
  const key = getPositionKey(board, 'w', castling, null);

  return {
    board,
    turn: 'w',
    castling,
    enPassant: null,
    halfmoveClock: 0,
    fullmoveNumber: 1,
    positionCounts: {[key]: 1},
    history: [],
    status: 'playing',
    winner: null,
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function findKing(
  board: (ChessPiece | null)[][],
  color: PieceColor,
): Square | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return {r, c};
      }
    }
  }
  return null;
}

function isSquareAttacked(
  board: (ChessPiece | null)[][],
  sq: Square,
  attackerColor: PieceColor,
): boolean {
  // Pawn attacks
  const pawnDir = attackerColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = sq.r + pawnDir;
    const pc = sq.c + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === attackerColor && p.type === 'p') return true;
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = sq.r + dr;
    const nc = sq.c + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === attackerColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = sq.r + dr;
      const kc = sq.c + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === attackerColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (Rook / Queen)
  const orthoDirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of orthoDirs) {
    let r = sq.r + dr;
    let c = sq.c + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'r' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diagDirs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diagDirs) {
    let r = sq.r + dr;
    let c = sq.c + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'b' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

function isKingInCheck(
  board: (ChessPiece | null)[][],
  color: PieceColor,
): boolean {
  const kingSq = findKing(board, color);
  if (!kingSq) return false;
  return isSquareAttacked(board, kingSq, oppositeColor(color));
}

export interface CheckingAttacker {
  square: Square;
  piece: ChessPiece;
}

export function findCheckingSquares(
  board: (ChessPiece | null)[][],
  kingColor: PieceColor,
): CheckingAttacker[] {
  const kingSq = findKing(board, kingColor);
  if (!kingSq) return [];
  const attackerColor = oppositeColor(kingColor);
  const attackers: CheckingAttacker[] = [];

  // Pawn attacks
  const pawnDir = attackerColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = kingSq.r + pawnDir;
    const pc = kingSq.c + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === attackerColor && p.type === 'p') {
        attackers.push({square: {r: pr, c: pc}, piece: p});
      }
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = kingSq.r + dr;
    const nc = kingSq.c + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === attackerColor && p.type === 'n') {
        attackers.push({square: {r: nr, c: nc}, piece: p});
      }
    }
  }

  // Orthogonal rays (Rook / Queen)
  const orthoDirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of orthoDirs) {
    let r = kingSq.r + dr;
    let c = kingSq.c + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'r' || p.type === 'q')) {
          attackers.push({square: {r, c}, piece: p});
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diagDirs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diagDirs) {
    let r = kingSq.r + dr;
    let c = kingSq.c + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'b' || p.type === 'q')) {
          attackers.push({square: {r, c}, piece: p});
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return attackers;
}

interface RawMove {
  from: Square;
  to: Square;
  piece: ChessPiece;
  captured?: ChessPiece;
  promotion?: PromotionType;
  isCastling?: 'K' | 'Q';
  isEnPassant?: boolean;
}

function applyRawMoveToBoard(
  board: (ChessPiece | null)[][],
  move: RawMove,
): (ChessPiece | null)[][] {
  const next = cloneBoard(board);
  next[move.from.r][move.from.c] = null;

  if (move.isEnPassant) {
    next[move.from.r][move.to.c] = null;
  }

  if (move.isCastling) {
    const row = move.from.r;
    if (move.isCastling === 'K') {
      next[row][5] = next[row][7];
      next[row][7] = null;
    } else {
      next[row][3] = next[row][0];
      next[row][0] = null;
    }
  }

  next[move.to.r][move.to.c] = move.promotion
    ? {color: move.piece.color, type: move.promotion}
    : {...move.piece};

  return next;
}

function generatePseudoMoves(state: ChessState): RawMove[] {
  const moves: RawMove[] = [];
  const {board, turn, castling, enPassant} = state;
  const enemy = oppositeColor(turn);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== turn) continue;
      const from = {r, c};

      if (piece.type === 'p') {
        const dir = turn === 'w' ? -1 : 1;
        const startRow = turn === 'w' ? 6 : 1;
        const promoRow = turn === 'w' ? 0 : 7;

        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoRow) {
            for (const promotion of ['q', 'r', 'b', 'n'] as PromotionType[]) {
              moves.push({from, to: {r: r1, c}, piece, promotion});
            }
          } else {
            moves.push({from, to: {r: r1, c}, piece});
            const r2 = r + dir * 2;
            if (r === startRow && !board[r2][c]) {
              moves.push({from, to: {r: r2, c}, piece});
            }
          }
        }

        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = board[r1][nc];
          if (target && target.color === enemy) {
            if (r1 === promoRow) {
              for (const promotion of ['q', 'r', 'b', 'n'] as PromotionType[]) {
                moves.push({
                  from,
                  to: {r: r1, c: nc},
                  piece,
                  captured: target,
                  promotion,
                });
              }
            } else {
              moves.push({
                from,
                to: {r: r1, c: nc},
                piece,
                captured: target,
              });
            }
          } else if (enPassant && enPassant.r === r1 && enPassant.c === nc) {
            const epCaptured = board[r][nc];
            if (epCaptured && epCaptured.color === enemy && epCaptured.type === 'p') {
              moves.push({
                from,
                to: {r: r1, c: nc},
                piece,
                captured: epCaptured,
                isEnPassant: true,
              });
            }
          }
        }
      } else if (piece.type === 'n') {
        const jumps = [
          [-2, -1],
          [-2, 1],
          [-1, -2],
          [-1, 2],
          [1, -2],
          [1, 2],
          [2, -1],
          [2, 1],
        ];
        for (const [dr, dc] of jumps) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = board[nr][nc];
          if (!target || target.color === enemy) {
            moves.push({
              from,
              to: {r: nr, c: nc},
              piece,
              captured: target || undefined,
            });
          }
        }
      } else if (
        piece.type === 'b' ||
        piece.type === 'r' ||
        piece.type === 'q'
      ) {
        const dirs: [number, number][] = [];
        if (piece.type === 'b' || piece.type === 'q') {
          dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        }
        if (piece.type === 'r' || piece.type === 'q') {
          dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        }
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const target = board[nr][nc];
            if (!target) {
              moves.push({from, to: {r: nr, c: nc}, piece});
            } else {
              if (target.color === enemy) {
                moves.push({
                  from,
                  to: {r: nr, c: nc},
                  piece,
                  captured: target,
                });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (piece.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = board[nr][nc];
            if (!target || target.color === enemy) {
              moves.push({
                from,
                to: {r: nr, c: nc},
                piece,
                captured: target || undefined,
              });
            }
          }
        }

        // Castling
        const homeRow = turn === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !isSquareAttacked(board, {r, c}, enemy)) {
          const canKingSide = turn === 'w' ? castling.wK : castling.bK;
          if (
            canKingSide &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7]?.type === 'r' &&
            board[homeRow][7]?.color === turn &&
            !isSquareAttacked(board, {r: homeRow, c: 5}, enemy) &&
            !isSquareAttacked(board, {r: homeRow, c: 6}, enemy)
          ) {
            moves.push({
              from,
              to: {r: homeRow, c: 6},
              piece,
              isCastling: 'K',
            });
          }

          const canQueenSide = turn === 'w' ? castling.wQ : castling.bQ;
          if (
            canQueenSide &&
            !board[homeRow][3] &&
            !board[homeRow][2] &&
            !board[homeRow][1] &&
            board[homeRow][0]?.type === 'r' &&
            board[homeRow][0]?.color === turn &&
            !isSquareAttacked(board, {r: homeRow, c: 3}, enemy) &&
            !isSquareAttacked(board, {r: homeRow, c: 2}, enemy)
          ) {
            moves.push({
              from,
              to: {r: homeRow, c: 2},
              piece,
              isCastling: 'Q',
            });
          }
        }
      }
    }
  }

  return moves;
}

function getLegalRawMoves(state: ChessState): RawMove[] {
  const pseudo = generatePseudoMoves(state);
  return pseudo.filter((mv) => {
    const nextBoard = applyRawMoveToBoard(state.board, mv);
    return !isKingInCheck(nextBoard, state.turn);
  });
}

function formatSan(
  move: RawMove,
  allLegalFromSameState: RawMove[],
  givesCheck: boolean,
  isMate: boolean,
): string {
  if (move.isCastling === 'K') {
    return `O-O${isMate ? '#' : givesCheck ? '+' : ''}`;
  }
  if (move.isCastling === 'Q') {
    return `O-O-O${isMate ? '#' : givesCheck ? '+' : ''}`;
  }

  let san = '';
  if (move.piece.type === 'p') {
    if (move.captured) {
      san += `${FILES[move.from.c]}x`;
    }
    san += squareName(move.to);
    if (move.promotion) {
      san += `=${move.promotion.toUpperCase()}`;
    }
  } else {
    const letter = move.piece.type.toUpperCase();
    const peers = allLegalFromSameState.filter(
      (other) =>
        other.piece.type === move.piece.type &&
        other.to.r === move.to.r &&
        other.to.c === move.to.c &&
        (other.from.r !== move.from.r || other.from.c !== move.from.c),
    );
    let disambig = '';
    if (peers.length > 0) {
      const sameFile = peers.some((p) => p.from.c === move.from.c);
      const sameRank = peers.some((p) => p.from.r === move.from.r);
      if (!sameFile) disambig = FILES[move.from.c];
      else if (!sameRank) disambig = RANKS[move.from.r];
      else disambig = squareName(move.from);
    }
    san += `${letter}${disambig}${move.captured ? 'x' : ''}${squareName(move.to)}`;
  }

  if (isMate) san += '#';
  else if (givesCheck) san += '+';
  return san;
}

function isInsufficientMaterial(board: (ChessPiece | null)[][]): boolean {
  const minors: {color: PieceColor; type: PieceType; squareColor: number}[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false;
      minors.push({color: p.color, type: p.type, squareColor: (r + c) % 2});
    }
  }

  if (minors.length <= 1) return true;
  if (
    minors.every(
      (m) => m.type === 'b' && m.squareColor === minors[0].squareColor,
    )
  ) {
    return true;
  }
  return false;
}

export function getLegalMoves(state: ChessState): ChessMove[] {
  if (
    state.status === 'checkmate' ||
    state.status === 'stalemate' ||
    state.status === 'draw_insufficient' ||
    state.status === 'draw_fifty' ||
    state.status === 'draw_repetition'
  ) {
    return [];
  }

  const legalRaw = getLegalRawMoves(state);
  return legalRaw.map((mv) => ({
    ...mv,
    san: `${FILES[mv.from.c]}${RANKS[mv.from.r]}-${FILES[mv.to.c]}${RANKS[mv.to.r]}`,
  }));
}

function updateCastlingRights(
  castling: CastlingRights,
  move: RawMove,
): CastlingRights {
  const next = {...castling};
  if (move.piece.type === 'k') {
    if (move.piece.color === 'w') {
      next.wK = false;
      next.wQ = false;
    } else {
      next.bK = false;
      next.bQ = false;
    }
  }
  if (move.piece.type === 'r') {
    if (move.from.r === 7 && move.from.c === 7) next.wK = false;
    if (move.from.r === 7 && move.from.c === 0) next.wQ = false;
    if (move.from.r === 0 && move.from.c === 7) next.bK = false;
    if (move.from.r === 0 && move.from.c === 0) next.bQ = false;
  }
  if (move.to.r === 7 && move.to.c === 7) next.wK = false;
  if (move.to.r === 7 && move.to.c === 0) next.wQ = false;
  if (move.to.r === 0 && move.to.c === 7) next.bK = false;
  if (move.to.r === 0 && move.to.c === 0) next.bQ = false;
  return next;
}

export function applyChessMove(
  state: ChessState,
  move: ChessMove,
  skipSanComputation = false,
): ChessState {
  const allLegal = skipSanComputation ? [] : getLegalRawMoves(state);
  const nextBoard = applyRawMoveToBoard(state.board, move);
  const nextTurn = oppositeColor(state.turn);
  const nextCastling = updateCastlingRights(state.castling, move);

  let nextEnPassant: Square | null = null;
  if (
    move.piece.type === 'p' &&
    Math.abs(move.to.r - move.from.r) === 2
  ) {
    nextEnPassant = {
      r: (move.from.r + move.to.r) / 2,
      c: move.from.c,
    };
  }

  const nextHalfmove =
    move.piece.type === 'p' || move.captured ? 0 : state.halfmoveClock + 1;
  const nextFullmove =
    state.turn === 'b' ? state.fullmoveNumber + 1 : state.fullmoveNumber;

  const posKey = getPositionKey(nextBoard, nextTurn, nextCastling, nextEnPassant);
  const nextCounts = {
    ...state.positionCounts,
    [posKey]: (state.positionCounts[posKey] || 0) + 1,
  };

  const probeState: ChessState = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfmoveClock: nextHalfmove,
    fullmoveNumber: nextFullmove,
    positionCounts: nextCounts,
    history: state.history,
    status: 'playing',
    winner: null,
  };

  const opponentReplies = getLegalRawMoves(probeState);
  const opponentInCheck = isKingInCheck(nextBoard, nextTurn);

  let nextStatus: GameStatus = opponentInCheck ? 'check' : 'playing';
  let winner: PieceColor | null = null;

  if (opponentReplies.length === 0) {
    if (opponentInCheck) {
      nextStatus = 'checkmate';
      winner = state.turn;
    } else {
      nextStatus = 'stalemate';
    }
  } else if (isInsufficientMaterial(nextBoard)) {
    nextStatus = 'draw_insufficient';
  } else if (nextHalfmove >= 100) {
    nextStatus = 'draw_fifty';
  } else if (nextCounts[posKey] >= 3) {
    nextStatus = 'draw_repetition';
  }

  const san = skipSanComputation
    ? move.san
    : formatSan(
        move,
        allLegal,
        opponentInCheck,
        nextStatus === 'checkmate',
      );

  const recordedMove: ChessMove = {
    ...move,
    san,
  };

  const snapshot: MoveSnapshot = {
    move: recordedMove,
    board: cloneBoard(state.board),
    turn: state.turn,
    castling: {...state.castling},
    enPassant: state.enPassant ? {...state.enPassant} : null,
    halfmoveClock: state.halfmoveClock,
    fullmoveNumber: state.fullmoveNumber,
    positionCounts: {...state.positionCounts},
    status: state.status,
    winner: state.winner,
  };

  return {
    ...probeState,
    history: [...state.history, snapshot],
    status: nextStatus,
    winner,
  };
}

export function undoChessMove(state: ChessState, steps = 1): ChessState {
  if (state.history.length === 0) return state;
  const targetIdx = Math.max(0, state.history.length - steps);
  const snap = state.history[targetIdx];
  return {
    board: cloneBoard(snap.board),
    turn: snap.turn,
    castling: {...snap.castling},
    enPassant: snap.enPassant ? {...snap.enPassant} : null,
    halfmoveClock: snap.halfmoveClock,
    fullmoveNumber: snap.fullmoveNumber,
    positionCounts: {...snap.positionCounts},
    history: state.history.slice(0, targetIdx),
    status: snap.status,
    winner: snap.winner,
  };
}

function evaluateBoard(board: (ChessPiece | null)[][]): number {
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const pstRow = piece.color === 'w' ? r : 7 - r;
      let positional = 0;
      switch (piece.type) {
        case 'p':
          positional = PAWN_PST[pstRow][c];
          break;
        case 'n':
          positional = KNIGHT_PST[pstRow][c];
          break;
        case 'b':
          positional = BISHOP_PST[pstRow][c];
          break;
        case 'r':
          positional = ROOK_PST[pstRow][c];
          break;
        case 'q':
          positional = QUEEN_PST[pstRow][c];
          break;
        case 'k':
          positional = KING_MID_PST[pstRow][c];
          break;
      }

      const val = PIECE_VALUES[piece.type] + positional;
      score += piece.color === 'w' ? val : -val;
    }
  }

  return score;
}

function orderMoves(moves: RawMove[]): RawMove[] {
  return [...moves].sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_VALUES[a.captured.type] * 10 - PIECE_VALUES[a.piece.type] : 0) +
      (a.promotion ? PIECE_VALUES[a.promotion] : 0) +
      (a.isCastling ? 60 : 0);
    const scoreB =
      (b.captured ? PIECE_VALUES[b.captured.type] * 10 - PIECE_VALUES[b.piece.type] : 0) +
      (b.promotion ? PIECE_VALUES[b.promotion] : 0) +
      (b.isCastling ? 60 : 0);
    return scoreB - scoreA;
  });
}

function applyLightState(state: ChessState, mv: RawMove): ChessState {
  const nextBoard = applyRawMoveToBoard(state.board, mv);
  const nextTurn = oppositeColor(state.turn);
  const nextCastling = updateCastlingRights(state.castling, mv);
  const nextEp =
    mv.piece.type === 'p' && Math.abs(mv.to.r - mv.from.r) === 2
      ? {r: (mv.from.r + mv.to.r) / 2, c: mv.from.c}
      : null;
  return {
    ...state,
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEp,
  };
}

function alphabeta(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
): number {
  const legal = getLegalRawMoves(state);
  if (legal.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      return maximizingWhite ? -100000 - depth : 100000 + depth;
    }
    return 0;
  }

  if (depth === 0) {
    return evaluateBoard(state.board);
  }

  const ordered = orderMoves(legal);

  if (maximizingWhite) {
    let best = -Infinity;
    for (const mv of ordered) {
      const next = applyLightState(state, mv);
      const val = alphabeta(next, depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const mv of ordered) {
      const next = applyLightState(state, mv);
      const val = alphabeta(next, depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (alpha >= beta) break;
    }
    return best;
  }
}

export function chooseBotMove(
  state: ChessState,
  difficulty: DifficultyLevel,
): ChessMove | null {
  const legal = getLegalMoves(state);
  if (legal.length === 0) return null;

  if (difficulty === 'easy') {
    const captures = legal.filter((m) => m.captured || m.promotion);
    if (captures.length > 0 && Math.random() < 0.65) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return legal[Math.floor(Math.random() * legal.length)];
  }

  const depth = difficulty === 'hard' ? 3 : 2;
  const maximizingWhite = state.turn === 'w';
  const ordered = orderMoves(legal) as ChessMove[];

  let bestScore = maximizingWhite ? -Infinity : Infinity;
  let bestMoves: ChessMove[] = [];

  for (const mv of ordered) {
    const next = applyLightState(state, mv);
    const val = alphabeta(
      next,
      depth - 1,
      -Infinity,
      Infinity,
      !maximizingWhite,
    );

    if (maximizingWhite) {
      if (val > bestScore) {
        bestScore = val;
        bestMoves = [mv];
      } else if (val === bestScore) {
        bestMoves.push(mv);
      }
    } else {
      if (val < bestScore) {
        bestScore = val;
        bestMoves = [mv];
      } else if (val === bestScore) {
        bestMoves.push(mv);
      }
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || legal[0];
}

const DISPLAY_MATERIAL_POINTS: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function getMaterialSummary(
  board: (ChessPiece | null)[][],
  history: MoveSnapshot[] = [],
): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  whiteAdvantage: number;
} {
  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      if (p.color === 'w') {
        whiteMaterial += DISPLAY_MATERIAL_POINTS[p.type];
      } else {
        blackMaterial += DISPLAY_MATERIAL_POINTS[p.type];
      }
    }
  }

  const orderRank: Record<PieceType, number> = {
    q: 0,
    r: 1,
    b: 2,
    n: 3,
    p: 4,
    k: 5,
  };
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const snap of history) {
    const cap = snap.move.captured;
    if (!cap) continue;
    if (snap.move.piece.color === 'w') {
      capturedByWhite.push(cap.type);
    } else {
      capturedByBlack.push(cap.type);
    }
  }

  capturedByWhite.sort((a, b) => orderRank[a] - orderRank[b]);
  capturedByBlack.sort((a, b) => orderRank[a] - orderRank[b]);

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteMaterial - blackMaterial,
  };
}
