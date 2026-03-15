export type Board = (null | 'X' | 'O')[];
export type Player = 'X' | 'O';

export function getWinner(board: Board): Player | 'draw' | null {
  const lines = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6],
  ];
  for (const [a,b,c] of lines) {
    if (board[a] && board[a] === board[b] && board[b] === board[c]) {
      return board[a] as Player;
    }
  }
  if (board.every(c => c !== null)) return 'draw';
  return null;
}

export function getAvailableMoves(board: Board): number[] {
  return board.map((c, i) => c === null ? i : -1).filter(i => i >= 0);
}

export type TreeNode = {
  id: string;
  board: Board;
  player: Player; // player who just played (or 'X' for root)
  move: number | null; // which cell was played to reach this node
  value: number; // minimax value: 1=X wins, -1=O wins, 0=draw
  winner: Player | 'draw' | null;
  children: TreeNode[];
  depth: number;
  isOptimal: boolean; // is this on the optimal path?
};

let nodeCounter = 0;

export function buildTree(
  board: Board,
  currentPlayer: Player,
  move: number | null,
  depth: number,
  parentId: string,
  maxDepth: number
): TreeNode {
  nodeCounter++;
  const id = `${parentId}-${nodeCounter}`;
  const winner = getWinner(board);

  const node: TreeNode = {
    id,
    board: [...board],
    player: currentPlayer === 'X' ? 'O' : 'X', // previous player made the move
    move,
    value: 0,
    winner,
    children: [],
    depth,
    isOptimal: false,
  };

  if (winner || depth >= maxDepth) {
    node.value = winner === 'X' ? 1 : winner === 'O' ? -1 : 0;
    return node;
  }

  const moves = getAvailableMoves(board);
  for (const m of moves) {
    const newBoard = [...board] as Board;
    newBoard[m] = currentPlayer;
    const child = buildTree(newBoard, currentPlayer === 'X' ? 'O' : 'X', m, depth + 1, id, maxDepth);
    node.children.push(child);
  }

  // Minimax value
  if (currentPlayer === 'X') {
    node.value = Math.max(...node.children.map(c => c.value), -Infinity);
  } else {
    node.value = Math.min(...node.children.map(c => c.value), Infinity);
  }

  return node;
}

export function markOptimalPath(node: TreeNode, isRoot: boolean = true): void {
  if (isRoot) node.isOptimal = true;
  if (!node.isOptimal) return;

  // Mark optimal children
  const optimalChildren = node.children.filter(c => c.value === node.value);
  // Only mark the first optimal child to show ONE optimal path
  if (optimalChildren.length > 0) {
    optimalChildren[0].isOptimal = true;
    markOptimalPath(optimalChildren[0], false);
  }
}

export function buildGameTree(maxDepth: number = 9): TreeNode {
  nodeCounter = 0;
  const root = buildTree(
    Array(9).fill(null) as Board,
    'X',
    null,
    0,
    'root',
    maxDepth
  );
  root.player = 'X'; // root: X is about to play
  markOptimalPath(root);
  return root;
}

export function countNodes(node: TreeNode): number {
  return 1 + node.children.reduce((s, c) => s + countNodes(c), 0);
}
