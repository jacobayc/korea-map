import React, { useMemo, useState } from 'react';
import { RotateCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { KOREA_MAP_DATA } from './KoreaMapSVG';
import { playCorrectSound, playFanfareSound, playWrongSound, speakKorean } from '../utils/speech';

interface PuzzlePiece {
  id: string;
  name: string;
  fullName: string;
  color: string;
  d: string;
  cx: number;
  cy: number;
  bbox: [number, number, number, number];
}

interface PuzzleModeProps {
  ttsEnabled: boolean;
  soundEnabled: boolean;
  onCompletePuzzle: (puzzleScope: string, placedIds: string[]) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const PuzzleMode: React.FC<PuzzleModeProps> = ({
  ttsEnabled,
  soundEnabled,
  onCompletePuzzle,
}) => {
  const [puzzleScope, setPuzzleScope] = useState<string>('provinces');
  const [placedIds, setPlacedIds] = useState<string[]>([]);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string>(
    '오른쪽 조각을 끌어다 지도 빈 자리에 놓거나, 조각을 누른 뒤 지도 위 자리를 눌러보세요!'
  );
  const [seed, setSeed] = useState(0);

  const pieces: PuzzlePiece[] = useMemo(() => {
    if (puzzleScope === 'provinces') {
      return KOREA_MAP_DATA.provinces.map((p) => ({
        id: p.id,
        name: p.shortName,
        fullName: p.name,
        color: p.color,
        d: p.d,
        cx: p.cx,
        cy: p.cy,
        bbox: p.bbox,
      }));
    }
    const prov = KOREA_MAP_DATA.provinces.find((p) => p.id === puzzleScope);
    const baseColor = prov?.color || '#93c5fd';
    return KOREA_MAP_DATA.regions
      .filter((r) => r.provinceId === puzzleScope)
      .map((r, i) => ({
        id: r.id,
        name: r.name,
        fullName: r.fullName,
        color: i % 2 === 0 ? baseColor : '#fde68a',
        d: r.d,
        cx: r.cx,
        cy: r.cy,
        bbox: r.bbox,
      }));
  }, [puzzleScope]);

  const shuffledTray = useMemo(
    () => shuffle(pieces).filter((p) => !placedIds.includes(p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pieces, placedIds, seed]
  );

  const viewBoxStr = useMemo(() => {
    if (puzzleScope === 'provinces') {
      return `0 0 ${KOREA_MAP_DATA.viewBox.width} ${KOREA_MAP_DATA.viewBox.height}`;
    }
    if (puzzleScope === 'jeju') {
      const b = KOREA_MAP_DATA.jejuInsetBox;
      return `${b.x - 10} ${b.y - 10} ${b.width + 20} ${b.height + 20}`;
    }
    const prov = KOREA_MAP_DATA.provinces.find((p) => p.id === puzzleScope);
    if (!prov) return `0 0 800 960`;
    const [x0, y0, x1, y1] = prov.bbox;
    const pad = Math.max(24, Math.max(x1 - x0, y1 - y0) * 0.14);
    return `${(x0 - pad).toFixed(1)} ${(y0 - pad).toFixed(1)} ${(x1 - x0 + pad * 2).toFixed(1)} ${(y1 - y0 + pad * 2).toFixed(1)}`;
  }, [puzzleScope]);

  const labelScale = useMemo(() => {
    const w = Number(viewBoxStr.split(' ')[2]) || 800;
    return w / 800;
  }, [viewBoxStr]);

  const resetPuzzle = (nextScope = puzzleScope) => {
    setPuzzleScope(nextScope);
    setPlacedIds([]);
    setSelectedPieceId(null);
    setDraggingId(null);
    setSeed((s) => s + 1);
    setMessage('조각을 끌어다 놓거나, 조각 선택 후 빈 칸을 눌러 퍼즐을 완성해 보세요!');
  };

  const tryPlacePiece = (pieceId: string, targetSlotId: string) => {
    if (placedIds.includes(targetSlotId)) return;
    const piece = pieces.find((p) => p.id === pieceId);
    if (!piece) return;

    if (pieceId === targetSlotId) {
      const nextPlaced = [...placedIds, pieceId];
      setPlacedIds(nextPlaced);
      setSelectedPieceId(null);
      setDraggingId(null);
      setMessage(`딱 맞았어요! 🎉 "${piece.fullName}" 조각을 제자리에 끼웠어요!`);
      playCorrectSound(soundEnabled);
      if (ttsEnabled) speakKorean(`${piece.fullName}! 딱 맞았어요!`, true);

      if (nextPlaced.length === pieces.length) {
        playFanfareSound(soundEnabled);
        if (ttsEnabled) speakKorean('와! 우리나라 지도 퍼즐을 모두 완성했어요! 정말 멋져요!', true);
        onCompletePuzzle(puzzleScope, nextPlaced);
      }
    } else {
      playWrongSound(soundEnabled);
      setMessage(`조금 달라요! "${piece.name}" 모양과 같은 빈칸을 찾아보세요.`);
    }
  };

  const isComplete = pieces.length > 0 && placedIds.length === pieces.length;

  return (
    <div>
      {/* Puzzle Scope Toolbar */}
      <div
        className="panel-card"
        style={{
          marginBottom: 16,
          padding: '12px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div className="toolbar-group">
          <span style={{ fontWeight: 800, fontSize: '0.92rem' }}>🧩 퍼즐 판 선택:</span>
          <select
            value={puzzleScope}
            onChange={(e) => resetPuzzle(e.target.value)}
            className="text-input"
            style={{ width: 'auto', padding: '6px 10px', fontSize: '0.86rem' }}
          >
            <option value="provinces">17개 광역시·도 퍼즐 (유치원·초등 추천)</option>
            <optgroup label="도별 시·군 퍼즐">
              {KOREA_MAP_DATA.provinces
                .filter(
                  (p) => KOREA_MAP_DATA.regions.filter((r) => r.provinceId === p.id).length > 1
                )
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} 퍼즐 (
                    {KOREA_MAP_DATA.regions.filter((r) => r.provinceId === p.id).length}조각)
                  </option>
                ))}
            </optgroup>
          </select>
        </div>

        <div className="toolbar-group">
          <span className="meta-pill green">
            완성도: {placedIds.length} / {pieces.length}
          </span>
          <button type="button" className="btn-secondary" onClick={() => resetPuzzle(puzzleScope)}>
            <RotateCcw size={15} /> 처음부터 다시
          </button>
        </div>
      </div>

      <div className="workspace-grid">
        {/* Left: Puzzle Board SVG */}
        <div className="map-stage-card">
          <div className="map-svg-wrap">
            <svg viewBox={viewBoxStr} className="korea-svg" aria-label="대한민국 지도 퍼즐판">
              {puzzleScope === 'provinces' && (
                <rect
                  x={KOREA_MAP_DATA.jejuInsetBox.x}
                  y={KOREA_MAP_DATA.jejuInsetBox.y}
                  width={KOREA_MAP_DATA.jejuInsetBox.width}
                  height={KOREA_MAP_DATA.jejuInsetBox.height}
                  rx={10}
                  fill="#dceefb"
                  stroke="#1f2430"
                  strokeWidth={2 * labelScale}
                />
              )}

              {pieces.map((slot) => {
                const isPlaced = placedIds.includes(slot.id);
                const bw = slot.bbox[2] - slot.bbox[0];
                const isSmall = bw < 26;

                return (
                  <g
                    key={slot.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
                      if (droppedId) tryPlacePiece(droppedId, slot.id);
                    }}
                    onClick={() => {
                      if (selectedPieceId) tryPlacePiece(selectedPieceId, slot.id);
                    }}
                    style={{ cursor: isPlaced ? 'default' : 'pointer' }}
                  >
                    <path
                      d={slot.d}
                      fill={isPlaced ? slot.color : '#ffffff'}
                      stroke={isPlaced ? '#1f2430' : '#94a3b8'}
                      strokeDasharray={isPlaced ? undefined : `${4 * labelScale} ${3 * labelScale}`}
                      strokeWidth={(isPlaced ? 2 : 1.5) * labelScale}
                      strokeLinejoin="round"
                      className="map-region-path"
                    />
                    {isSmall && !isPlaced && (
                      <circle cx={slot.cx} cy={slot.cy} r={16 * labelScale} fill="transparent" />
                    )}
                    {isPlaced && (
                      <text
                        x={slot.cx}
                        y={slot.cy}
                        fontSize={(puzzleScope === 'provinces' ? 14 : 11) * labelScale}
                        className="map-label"
                      >
                        {slot.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Piece Tray */}
        <div className="panel-card">
          <div className="panel-body">
            <div className="feedback-banner hint" style={{ marginTop: 0, marginBottom: 14 }}>
              <Sparkles size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              {message}
            </div>

            {isComplete ? (
              <div style={{ textAlign: 'center', padding: '28px 10px' }}>
                <CheckCircle2 size={52} color="#16a34a" style={{ marginBottom: 10 }} />
                <h3 className="info-title">퍼즐 완성! 🎉</h3>
                <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
                  모든 지역 조각을 제자리에 완벽하게 맞췄어요!
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => resetPuzzle(puzzleScope)}
                >
                  <RotateCcw size={16} /> 한 번 더 맞추기
                </button>
              </div>
            ) : (
              <div className="puzzle-tray">
                {shuffledTray.map((piece) => {
                  const [x0, y0, x1, y1] = piece.bbox;
                  const pad = Math.max(4, Math.max(x1 - x0, y1 - y0) * 0.14);
                  const miniVb = `${x0 - pad} ${y0 - pad} ${Math.max(10, x1 - x0 + pad * 2)} ${Math.max(
                    10,
                    y1 - y0 + pad * 2
                  )}`;
                  const isSelected = selectedPieceId === piece.id;

                  return (
                    <div
                      key={piece.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggingId(piece.id);
                        setSelectedPieceId(piece.id);
                        e.dataTransfer.setData('text/plain', piece.id);
                      }}
                      onClick={() => {
                        setSelectedPieceId(isSelected ? null : piece.id);
                        if (ttsEnabled) speakKorean(`${piece.name}! 빈 지도에 끼워보세요.`, true);
                      }}
                      className={`puzzle-piece-card ${isSelected ? 'selected' : ''}`}
                    >
                      <svg viewBox={miniVb} width={64} height={58}>
                        <path
                          d={piece.d}
                          fill={piece.color}
                          stroke="#1f2430"
                          strokeWidth={Math.max(0.8, (x1 - x0) * 0.03)}
                          strokeLinejoin="round"
                        />
                      </svg>
                      <div className="puzzle-piece-name">{piece.name}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
