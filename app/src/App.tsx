import { useState, useMemo, useRef, useEffect } from 'react';
import { buildGameTree, countNodes, getWinner, getAvailableMoves } from './tictactoe';
import type { TreeNode, Board, Player } from './tictactoe';
import './App.css';

const CELL_SIZE = 44;
const LEVEL_HEIGHT = 100;
const H_GAP = 4;

// Layout tree: compute x,y for each node
type LayoutNode = TreeNode & { x: number; y: number; layoutChildren: LayoutNode[] };

function layoutTree(node: TreeNode, depth: number, leftBound: number): LayoutNode {
  if (node.children.length === 0) {
    const ln: LayoutNode = { ...node, x: leftBound + CELL_SIZE / 2, y: depth * LEVEL_HEIGHT + 40, layoutChildren: [] };
    return ln;
  }
  const childLayouts: LayoutNode[] = [];
  let x = leftBound;
  for (const child of node.children) {
    const lc = layoutTree(child, depth + 1, x);
    childLayouts.push(lc);
    x = lc.x + Math.floor((CELL_SIZE + H_GAP) * Math.pow(3, Math.max(0, 8 - depth - child.depth))) + CELL_SIZE;
  }
  const cx = (childLayouts[0].x + childLayouts[childLayouts.length - 1].x) / 2;
  const ln: LayoutNode = { ...node, x: cx, y: depth * LEVEL_HEIGHT + 40, layoutChildren: childLayouts };
  return ln;
}

function getValueColor(v: number): string {
  if (v > 0) return '#4ade80';
  if (v < 0) return '#f87171';
  return '#facc15';
}

function valueLabel(v: number): string {
  if (v > 0) return 'X勝利';
  if (v < 0) return 'O勝利';
  return '引き分け';
}

function BoardMini({ board, lastMove, size = 36 }: { board: Board; lastMove: number | null; size?: number }) {
  const cell = size / 3;
  return (
    <svg width={size} height={size}>
      {[1, 2].map(i => (
        <line key={`v${i}`} x1={cell * i} y1={0} x2={cell * i} y2={size} stroke="#334155" strokeWidth="1" />
      ))}
      {[1, 2].map(i => (
        <line key={`h${i}`} x1={0} y1={cell * i} x2={size} y2={cell * i} stroke="#334155" strokeWidth="1" />
      ))}
      {board.map((v, idx) => {
        const cx = (idx % 3) * cell + cell / 2;
        const cy = Math.floor(idx / 3) * cell + cell / 2;
        const isLast = idx === lastMove;
        if (v === 'X') return (
          <text key={idx} x={cx} y={cy + 4} fontSize={cell * 0.7} textAnchor="middle" fill={isLast ? '#7dd3fc' : '#60a5fa'} fontWeight="bold">X</text>
        );
        if (v === 'O') return (
          <text key={idx} x={cx} y={cy + 4} fontSize={cell * 0.7} textAnchor="middle" fill={isLast ? '#fda4af' : '#f472b6'} fontWeight="bold">O</text>
        );
        return null;
      })}
    </svg>
  );
}

export default function App() {
  const [maxDepth, setMaxDepth] = useState(3);
  const [selectedNode, setSelectedNode] = useState<TreeNode | null>(null);
  const [showOptimal, setShowOptimal] = useState(true);
  const [filterValue, setFilterValue] = useState<'all' | '1' | '0' | '-1'>('all');
  const [playBoard, setPlayBoard] = useState<Board>(Array(9).fill(null));
  const [playTurn, setPlayTurn] = useState<Player>('X');
  const [tab, setTab] = useState<'tree' | 'play' | 'info'>('tree');
  const svgRef = useRef<SVGSVGElement>(null);

  const tree = useMemo(() => {
    const t = buildGameTree(maxDepth);
    return t;
  }, [maxDepth]);

  const totalNodes = useMemo(() => countNodes(tree), [tree]);

  // Flatten all nodes for rendering
  function flatten(node: LayoutNode): LayoutNode[] {
    return [node, ...node.layoutChildren.flatMap(flatten)];
  }

  // Build layout - only for small trees
  const layout = useMemo(() => {
    if (maxDepth > 4) return null;
    return layoutTree(tree, 0, 0);
  }, [tree, maxDepth]);

  const allNodes = useMemo(() => {
    if (!layout) return [];
    return flatten(layout);
  }, [layout]);

  const svgWidth = layout ? Math.max(...allNodes.map(n => n.x)) + CELL_SIZE + 20 : 800;
  const svgHeight = (maxDepth + 1) * LEVEL_HEIGHT + 80;

  // Edge rendering
  function renderEdges(node: LayoutNode): React.ReactNode[] {
    return node.layoutChildren.flatMap(child => [
      <line
        key={`edge-${node.id}-${child.id}`}
        x1={node.x}
        y1={node.y}
        x2={child.x}
        y2={child.y}
        stroke={showOptimal && child.isOptimal ? '#4ade80' : '#1e293b'}
        strokeWidth={showOptimal && child.isOptimal ? 2 : 1}
        strokeDasharray={child.isOptimal ? undefined : '3,3'}
        opacity={0.7}
      />,
      ...renderEdges(child),
    ]);
  }

  // Play mode
  const playWinner = getWinner(playBoard);
  const playMoves = playWinner ? [] : getAvailableMoves(playBoard);

  const playCell = (idx: number) => {
    if (playBoard[idx] || playWinner) return;
    const nb = [...playBoard] as Board;
    nb[idx] = playTurn;
    setPlayBoard(nb);
    setPlayTurn(t => t === 'X' ? 'O' : 'X');
  };

  const resetPlay = () => {
    setPlayBoard(Array(9).fill(null));
    setPlayTurn('X');
  };

  // Find the tree node that matches current play state
  const findMatchingNode = (node: TreeNode, board: Board): TreeNode | null => {
    if (JSON.stringify(node.board) === JSON.stringify(board)) return node;
    for (const child of node.children) {
      const found = findMatchingNode(child, board);
      if (found) return found;
    }
    return null;
  };

  const currentPlayNode = useMemo(() => {
    if (maxDepth < 9) return null;
    return findMatchingNode(tree, playBoard);
  }, [tree, playBoard, maxDepth]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>♟ ゲーム木可視化器</h1>
        <p className="header-sub">三目並べの全ゲーム木 &amp; ミニマックスアルゴリズム</p>
      </header>

      <div className="tab-bar">
        <button className={`tab ${tab === 'tree' ? 'active' : ''}`} onClick={() => setTab('tree')}>木を探索</button>
        <button className={`tab ${tab === 'play' ? 'active' : ''}`} onClick={() => setTab('play')}>実際に対戦</button>
        <button className={`tab ${tab === 'info' ? 'active' : ''}`} onClick={() => setTab('info')}>解説</button>
      </div>

      {tab === 'tree' && (
        <div className="tree-tab">
          <div className="controls">
            <div className="control-group">
              <label>探索深さ: {maxDepth}</label>
              <input
                type="range" min={1} max={5} value={maxDepth}
                onChange={e => { setMaxDepth(parseInt(e.target.value)); setSelectedNode(null); }}
                className="depth-slider"
              />
              <span className="node-count">総ノード数: <strong>{totalNodes.toLocaleString()}</strong></span>
            </div>
            <div className="control-group">
              <label className="toggle">
                <input type="checkbox" checked={showOptimal} onChange={e => setShowOptimal(e.target.checked)} />
                最善手の経路を表示
              </label>
              <select
                value={filterValue}
                onChange={e => setFilterValue(e.target.value as typeof filterValue)}
                className="filter-select"
              >
                <option value="all">すべて表示</option>
                <option value="1">X勝利のみ</option>
                <option value="0">引き分けのみ</option>
                <option value="-1">O勝利のみ</option>
              </select>
            </div>
          </div>

          <div className="legend">
            <span className="leg-item"><span className="leg-dot" style={{ background: '#4ade80' }} />X勝利(+1)</span>
            <span className="leg-item"><span className="leg-dot" style={{ background: '#facc15' }} />引き分け(0)</span>
            <span className="leg-item"><span className="leg-dot" style={{ background: '#f87171' }} />O勝利(-1)</span>
            {showOptimal && <span className="leg-item"><span className="leg-line" style={{ background: '#4ade80' }} />最善手の経路</span>}
          </div>

          {maxDepth > 4 ? (
            <div className="too-large-msg">
              深さ5以上は <strong>{totalNodes.toLocaleString()}</strong> ノードになるため<br />
              ビジュアライズは省略しています。<br />
              「実際に対戦」タブで最善手を確認できます。
            </div>
          ) : (
            <div className="tree-scroll">
              <svg ref={svgRef} width={svgWidth} height={svgHeight} className="tree-svg">
                {layout && renderEdges(layout)}
                {allNodes
                  .filter(n => filterValue === 'all' || String(n.value) === filterValue)
                  .map(n => (
                    <g
                      key={n.id}
                      transform={`translate(${n.x},${n.y})`}
                      className="tree-node"
                      onClick={() => setSelectedNode(n)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={-CELL_SIZE / 2}
                        y={-CELL_SIZE / 2}
                        width={CELL_SIZE}
                        height={CELL_SIZE}
                        rx={4}
                        fill={n.winner ? getValueColor(n.value) + '33' : '#0f1a30'}
                        stroke={n.isOptimal && showOptimal ? '#4ade80' : getValueColor(n.value)}
                        strokeWidth={n.isOptimal && showOptimal ? 2 : 1}
                        opacity={selectedNode && selectedNode.id !== n.id ? 0.6 : 1}
                      />
                      <foreignObject x={-CELL_SIZE / 2 + 2} y={-CELL_SIZE / 2 + 2} width={CELL_SIZE - 4} height={CELL_SIZE - 4}>
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <BoardMini board={n.board} lastMove={n.move} size={CELL_SIZE - 6} />
                        </div>
                      </foreignObject>
                      <text x={0} y={CELL_SIZE / 2 + 10} fontSize={9} textAnchor="middle" fill={getValueColor(n.value)}>
                        {n.value > 0 ? '+1' : n.value < 0 ? '-1' : '0'}
                      </text>
                    </g>
                  ))}
              </svg>
            </div>
          )}

          {selectedNode && (
            <div className="node-detail">
              <div className="nd-header">
                <span>選択中のノード</span>
                <button className="nd-close" onClick={() => setSelectedNode(null)}>✕</button>
              </div>
              <div className="nd-body">
                <div className="nd-board">
                  {selectedNode.board.map((c, i) => (
                    <div key={i} className={`nd-cell ${selectedNode.move === i ? 'last' : ''}`}>
                      {c}
                    </div>
                  ))}
                </div>
                <div className="nd-info">
                  <div className="nd-row"><span>深さ:</span><span>{selectedNode.depth}</span></div>
                  <div className="nd-row"><span>ミニマックス値:</span><strong style={{ color: getValueColor(selectedNode.value) }}>{selectedNode.value} ({valueLabel(selectedNode.value)})</strong></div>
                  <div className="nd-row"><span>子ノード数:</span><span>{selectedNode.children.length}</span></div>
                  {selectedNode.winner && <div className="nd-row"><span>結果:</span><span style={{ color: getValueColor(selectedNode.value) }}>終局 - {selectedNode.winner === 'draw' ? '引き分け' : `${selectedNode.winner}の勝利`}</span></div>}
                  <div className="nd-row"><span>最善手:</span><span>{selectedNode.isOptimal ? '✅ このノードは最善経路上' : 'この経路は最善ではない'}</span></div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'play' && (
        <div className="play-tab">
          <div className="play-header">
            <h2>AIと対戦（ミニマックス最善手）</h2>
            <p className="play-sub">あなたはXです。AIはOを担当し、常に最善手を選びます。</p>
          </div>

          <div className="play-board">
            {playBoard.map((c, i) => (
              <button
                key={i}
                className={`play-cell ${c ? 'filled' : ''} ${playMoves.includes(i) && !playWinner ? 'available' : ''}`}
                onClick={() => playCell(i)}
                disabled={!!c || !!playWinner || playTurn !== 'X'}
              >
                <span className={c === 'X' ? 'px' : 'po'}>{c}</span>
              </button>
            ))}
          </div>

          {playWinner && (
            <div className={`play-result ${playWinner === 'draw' ? 'draw' : playWinner === 'X' ? 'win' : 'lose'}`}>
              {playWinner === 'draw' ? '引き分け！' : playWinner === 'X' ? 'あなたの勝ち！（AIを倒した！）' : 'AIの勝ち！'}
            </div>
          )}
          {!playWinner && playTurn === 'O' && playMoves.length > 0 && (
            <div className="ai-thinking">AIが考えています...</div>
          )}
          {!playWinner && playTurn === 'X' && <div className="your-turn">あなたの番（X）</div>}

          {currentPlayNode && (
            <div className="play-node-info">
              <div>現在の局面: ミニマックス値 = <strong style={{ color: getValueColor(currentPlayNode.value) }}>{currentPlayNode.value} ({valueLabel(currentPlayNode.value)})</strong></div>
              <div className="optimal-moves">
                <span>AIの最善手: </span>
                {currentPlayNode.children
                  .filter(c => c.value === currentPlayNode.value)
                  .slice(0, 3)
                  .map(c => (
                    <span key={c.id} className="opt-move-badge">マス{c.move! + 1}</span>
                  ))}
              </div>
            </div>
          )}

          <div className="play-actions">
            <button className="reset-btn" onClick={resetPlay}>リセット</button>
          </div>

          <AIPlayer board={playBoard} turn={playTurn} winner={playWinner} onPlay={playCell} tree={tree} />
        </div>
      )}

      {tab === 'info' && (
        <div className="info-tab">
          <h2>ミニマックスアルゴリズムとは</h2>
          <div className="info-section">
            <h3>ゲーム木の仕組み</h3>
            <p>三目並べの全ゲーム木には最大で<strong>362,880通り</strong>のゲーム進行があります。ミニマックスは全ての可能性を事前に計算して最善手を決定します。</p>
          </div>
          <div className="info-section">
            <h3>評価値の意味</h3>
            <div className="info-values">
              <div className="iv-item" style={{ borderColor: '#4ade80' }}><strong style={{ color: '#4ade80' }}>+1</strong>Xが最善手を選べば勝つ局面</div>
              <div className="iv-item" style={{ borderColor: '#facc15' }}><strong style={{ color: '#facc15' }}>0</strong>両者最善手なら引き分けになる局面</div>
              <div className="iv-item" style={{ borderColor: '#f87171' }}><strong style={{ color: '#f87171' }}>-1</strong>Oが最善手を選べば勝つ局面</div>
            </div>
          </div>
          <div className="info-section">
            <h3>木の深さとノード数</h3>
            <div className="depth-table">
              {[1,2,3,4,5].map(d => {
                const t = buildGameTree(d);
                const n = countNodes(t);
                return (
                  <div key={d} className="dt-row">
                    <span>深さ {d}</span>
                    <div className="dt-bar-wrap">
                      <div className="dt-bar" style={{ width: `${Math.min(100, (n / 5000) * 100)}%` }} />
                    </div>
                    <span>{n.toLocaleString()} ノード</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="info-section">
            <h3>三目並べの完全解析</h3>
            <p>三目並べは「完全情報ゲーム」です。両者が最善手を選び続ければ<strong>必ず引き分け</strong>になります。これは木の根ノードの評価値が0であることから証明されます。</p>
          </div>
        </div>
      )}
    </div>
  );
}

// AI Player component
function AIPlayer({
  board, turn, winner, onPlay, tree
}: {
  board: Board;
  turn: Player;
  winner: ReturnType<typeof getWinner>;
  onPlay: (i: number) => void;
  tree: TreeNode;
}) {
  const findMatchingNode = (node: TreeNode, b: Board): TreeNode | null => {
    if (JSON.stringify(node.board) === JSON.stringify(b)) return node;
    for (const child of node.children) {
      const found = findMatchingNode(child, b);
      if (found) return found;
    }
    return null;
  };

  useEffect(() => {
    if (turn !== 'O' || winner) return;

    const timer = setTimeout(() => {
      const node = findMatchingNode(tree, board);
      if (!node || node.children.length === 0) {
        // Fallback: pick first available
        const available = getAvailableMoves(board);
        if (available.length > 0) onPlay(available[0]);
        return;
      }
      // Pick optimal child
      const best = node.children.reduce((best, c) =>
        c.value < best.value ? c : best
      , node.children[0]);
      if (best.move !== null) onPlay(best.move);
    }, 500);

    return () => clearTimeout(timer);
  }, [board, turn, winner]);

  return null;
}
