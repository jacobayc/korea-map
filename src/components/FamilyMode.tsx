import React, { useMemo, useState } from 'react';
import { Trophy, Users, Play, RotateCcw, ZoomIn } from 'lucide-react';
import { KoreaMapSVG, KOREA_MAP_DATA } from './KoreaMapSVG';
import type { MapVisualTheme, ProvincePathData, RegionPathData } from '../types/map';
import { playCorrectSound, playFanfareSound, playWrongSound, speakKorean } from '../utils/speech';

interface FamilyModeProps {
  visualTheme: MapVisualTheme;
  ttsEnabled: boolean;
  soundEnabled: boolean;
}

type PlayerScope = 'provinces' | 'all-regions' | 'gyeonggi' | 'gangwon' | 'chungnam' | 'gyeongbuk' | 'jeonnam';

interface PlayerConfig {
  name: string;
  scope: PlayerScope;
  score: number;
}

interface TurnQuestion {
  id: string;
  fullName: string;
  isProvince: boolean;
  provinceId: string;
}

const SCOPE_OPTIONS: { value: PlayerScope; label: string }[] = [
  { value: 'provinces', label: '🌱 17개 광역시·도 (어린이 추천)' },
  { value: 'gangwon', label: '🧭 강원도 18개 시·군' },
  { value: 'chungnam', label: '🧭 충청남도 15개 시·군' },
  { value: 'jeonnam', label: '🧭 전라남도 22개 시·군' },
  { value: 'gyeongbuk', label: '🧭 경상북도 22개 시·군' },
  { value: 'gyeonggi', label: '🧭 경기도 31개 시·군' },
  { value: 'all-regions', label: '🎓 전국 163개 시·군 전체 (어른 추천)' },
];

function pickRandomQuestion(scope: PlayerScope): TurnQuestion {
  if (scope === 'provinces') {
    const p = KOREA_MAP_DATA.provinces[Math.floor(Math.random() * KOREA_MAP_DATA.provinces.length)];
    return { id: p.id, fullName: p.name, isProvince: true, provinceId: p.id };
  }
  const pool =
    scope === 'all-regions'
      ? KOREA_MAP_DATA.regions
      : KOREA_MAP_DATA.regions.filter((r) => r.provinceId === scope);
  const r = pool[Math.floor(Math.random() * pool.length)];
  return { id: r.id, fullName: r.fullName, isProvince: false, provinceId: r.provinceId };
}

export const FamilyMode: React.FC<FamilyModeProps> = ({
  visualTheme,
  ttsEnabled,
  soundEnabled,
}) => {
  const [players, setPlayers] = useState<[PlayerConfig, PlayerConfig]>([
    { name: '우리 아이', scope: 'provinces', score: 0 },
    { name: '엄마 · 아빠', scope: 'all-regions', score: 0 },
  ]);
  const [started, setStarted] = useState(false);
  const [totalTurns] = useState(10); // 5 turns each
  const [turnIndex, setTurnIndex] = useState(0);
  const [question, setQuestion] = useState<TurnQuestion | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [flash, setFlash] = useState<{ id: string; type: 'correct' | 'wrong' } | null>(null);
  const [capitalZoom, setCapitalZoom] = useState(false);

  const activePlayerIdx = turnIndex % 2;
  const activePlayer = players[activePlayerIdx];
  const isFinished = started && turnIndex >= totalTurns;

  const startGame = () => {
    const resetPlayers: [PlayerConfig, PlayerConfig] = [
      { ...players[0], score: 0 },
      { ...players[1], score: 0 },
    ];
    setPlayers(resetPlayers);
    setTurnIndex(0);
    setStarted(true);
    setFeedback(null);
    setFlash(null);
    setCapitalZoom(false);
    const q = pickRandomQuestion(resetPlayers[0].scope);
    setQuestion(q);
    if (ttsEnabled) {
      speakKorean(`${resetPlayers[0].name} 차례! ${q.fullName}, 어디에 있을까요?`, true);
    }
  };

  const nextTurn = (nextIdx: number) => {
    window.setTimeout(() => {
      setFlash(null);
      setFeedback(null);
      setCapitalZoom(false);
      if (nextIdx >= totalTurns) {
        setTurnIndex(nextIdx);
        playFanfareSound(soundEnabled);
        return;
      }
      setTurnIndex(nextIdx);
      const nextP = players[nextIdx % 2];
      const q = pickRandomQuestion(nextP.scope);
      setQuestion(q);
      if (ttsEnabled) {
        speakKorean(`${nextP.name} 차례! ${q.fullName}, 어디에 있을까요?`, true);
      }
    }, 1000);
  };

  const handleAnswer = (clickedId: string, clickedName: string) => {
    if (!question || isFinished || flash) return;
    if (clickedId === question.id) {
      playCorrectSound(soundEnabled);
      setFlash({ id: clickedId, type: 'correct' });
      setFeedback({ type: 'success', text: `정답! ${activePlayer.name} 1점 획득! 🎉` });
      setPlayers((prev) => {
        const copy: [PlayerConfig, PlayerConfig] = [{ ...prev[0] }, { ...prev[1] }];
        copy[activePlayerIdx].score += 1;
        return copy;
      });
    } else {
      playWrongSound(soundEnabled);
      setFlash({ id: clickedId, type: 'wrong' });
      setFeedback({
        type: 'error',
        text: `아쉬워요! 누른 곳은 "${clickedName}"이에요. 정답은 "${question.fullName}"!`,
      });
    }
    nextTurn(turnIndex + 1);
  };

  const focusedProvId = useMemo(() => {
    if (!activePlayer) return null;
    if (activePlayer.scope === 'provinces' || activePlayer.scope === 'all-regions') return null;
    return activePlayer.scope;
  }, [activePlayer]);

  if (!started) {
    return (
      <div className="panel-card" style={{ maxWidth: 720, margin: '0 auto' }}>
        <div className="panel-body">
          <h2 className="info-title" style={{ marginBottom: 6 }}>
            <Users size={24} style={{ verticalAlign: '-4px', marginRight: 8, color: '#2563eb' }} />
            가족 함께하기 (2인 패스 앤 플레이)
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: 0 }}>
            아이와 어른이 번갈아 문제를 풀어요! 참가자별로 난이도를 다르게 설정해서 공정하게
            대결할 수 있습니다.
          </p>

          <div className="player-cards" style={{ marginTop: 18 }}>
            {[0, 1].map((idx) => (
              <div key={idx} className={`player-card ${idx === 1 ? 'p2' : ''}`}>
                <div style={{ fontWeight: 800, marginBottom: 8 }}>
                  {idx === 0 ? '🔵 플레이어 1' : '🟠 플레이어 2'}
                </div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  이름
                </label>
                <input
                  type="text"
                  className="text-input"
                  style={{ marginTop: 4, marginBottom: 10 }}
                  value={players[idx].name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPlayers((prev) => {
                      const copy: [PlayerConfig, PlayerConfig] = [{ ...prev[0] }, { ...prev[1] }];
                      copy[idx].name = val;
                      return copy;
                    });
                  }}
                />
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  출제 난이도
                </label>
                <select
                  className="text-input"
                  style={{ marginTop: 4 }}
                  value={players[idx].scope}
                  onChange={(e) => {
                    const val = e.target.value as PlayerScope;
                    setPlayers((prev) => {
                      const copy: [PlayerConfig, PlayerConfig] = [{ ...prev[0] }, { ...prev[1] }];
                      copy[idx].scope = val;
                      return copy;
                    });
                  }}
                >
                  {SCOPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%', padding: '13px 18px', fontSize: '1rem' }}
            onClick={startGame}
          >
            <Play size={18} /> 가족 대결 시작하기! (총 {totalTurns}라운드)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-grid">
      {/* Left: Map */}
      <div className="map-stage-card">
        <div className="map-toolbar">
          <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>
            {activePlayer.name}의 지도 ({SCOPE_OPTIONS.find((o) => o.value === activePlayer.scope)?.label})
          </span>
          {activePlayer.scope === 'all-regions' && (
            <button
              type="button"
              className={`chip-btn ${capitalZoom ? 'active' : ''}`}
              onClick={() => setCapitalZoom((z) => !z)}
            >
              <ZoomIn size={14} /> {capitalZoom ? '전국 보기' : '수도권 확대'}
            </button>
          )}
        </div>
        <KoreaMapSVG
          granularity={activePlayer.scope === 'provinces' ? 'province' : 'region'}
          focusedProvinceId={focusedProvId}
          capitalZoom={capitalZoom}
          visualTheme={visualTheme}
          hideLabels={true}
          flashFeedback={flash}
          onSelectProvince={(p: ProvincePathData) => handleAnswer(p.id, p.name)}
          onSelectRegion={(r: RegionPathData) => handleAnswer(r.id, r.fullName)}
        />
      </div>

      {/* Right: Scoreboard & Prompt */}
      <div className="panel-card">
        <div className="panel-body">
          <div className="player-cards">
            {players.map((p, idx) => (
              <div
                key={idx}
                className={`player-card ${idx === 1 ? 'p2' : ''} ${
                  !isFinished && activePlayerIdx === idx ? 'active-turn' : ''
                }`}
              >
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  {!isFinished && activePlayerIdx === idx ? '👉 지금 차례!' : `플레이어 ${idx + 1}`}
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', marginTop: 2 }}>
                  {p.name}
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 4 }}>{p.score}점</div>
              </div>
            ))}
          </div>

          {isFinished ? (
            <div style={{ textAlign: 'center', padding: '20px 8px' }}>
              <Trophy size={48} color="#d97706" style={{ marginBottom: 8 }} />
              <h3 className="info-title">
                {players[0].score === players[1].score
                  ? '무승부! 둘 다 최고예요! 🤝'
                  : players[0].score > players[1].score
                    ? `${players[0].name} 승리! 🎉`
                    : `${players[1].name} 승리! 🎉`}
              </h3>
              <p style={{ color: 'var(--text-secondary)' }}>
                {players[0].name} {players[0].score}점 vs {players[1].name} {players[1].score}점
              </p>
              <div className="action-row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn-primary" onClick={startGame}>
                  <RotateCcw size={16} /> 한 판 더 하기
                </button>
                <button type="button" className="btn-secondary" onClick={() => setStarted(false)}>
                  참가자 설정 바꾸기
                </button>
              </div>
            </div>
          ) : question ? (
            <div>
              <div className="quiz-question-box">
                <div className="quiz-prompt-label">
                  라운드 {turnIndex + 1} / {totalTurns} · {activePlayer.name} 차례
                </div>
                <p className="quiz-prompt-main">
                  &ldquo;{question.fullName}&rdquo;을(를) 지도에서 찾아 눌러주세요!
                </p>
              </div>
              {feedback && <div className={`feedback-banner ${feedback.type}`}>{feedback.text}</div>}
              <div className="action-row">
                <button type="button" className="btn-secondary" onClick={() => setStarted(false)}>
                  대결 종료
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
