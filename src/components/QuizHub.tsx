import React, { useEffect, useMemo, useState } from 'react';
import {
  Lightbulb,
  RotateCcw,
  Timer,
  Trophy,
  Volume2,
  Zap,
  AlertCircle,
  CheckCircle2,
  ZoomIn,
} from 'lucide-react';
import { KoreaMapSVG, KOREA_MAP_DATA } from './KoreaMapSVG';
import { getProvinceKnowledge, getRegionKnowledge } from '../data/regionKnowledge';
import type {
  DifficultyMode,
  MapVisualTheme,
  ProvincePathData,
  QuizType,
  RegionPathData,
  UserProgress,
} from '../types/map';
import { getDirectionHint } from '../utils/direction';
import { playCorrectSound, playFanfareSound, playWrongSound, speakKorean } from '../utils/speech';

interface QuizTarget {
  id: string;
  label: string;
  fullName: string;
  provinceId: string;
  provinceName: string;
  cx: number;
  cy: number;
  isJeju: boolean;
  clueText: string;
  specialtyNames: string[];
}

interface QuizHubProps {
  difficulty: DifficultyMode;
  visualTheme: MapVisualTheme;
  ttsEnabled: boolean;
  soundEnabled: boolean;
  progress: UserProgress;
  pinnedTargetId?: string | null;
  onClearPinnedTarget?: () => void;
  onRecordResult: (id: string, isCorrect: boolean, specialtyNames?: string[]) => void;
  onUpdateBestTimeAttack: (score: number) => void;
}

const QUIZ_MODES: { id: QuizType; title: string; desc: string; icon: string }[] = [
  { id: 'location', title: '여기 어디게?', desc: '지명을 보고 지도에서 위치 찾기', icon: '📍' },
  { id: 'name', title: '이 지역 이름은?', desc: '반짝이는 지역의 이름 맞히기', icon: '🏷️' },
  { id: 'clue', title: '특산물·명소 퀴즈', desc: '특산물과 명소 단서로 지역 찾기', icon: '🍊' },
  { id: 'timeattack', title: '백지도 타임어택', desc: '60초 동안 최대한 많이 맞히기', icon: '⏱️' },
  { id: 'wrong-review', title: '오답 노트 복습', desc: '자주 틀린 지역만 모아 다시 풀기', icon: '📝' },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const QuizHub: React.FC<QuizHubProps> = ({
  difficulty,
  visualTheme,
  ttsEnabled,
  soundEnabled,
  progress,
  pinnedTargetId = null,
  onClearPinnedTarget,
  onRecordResult,
  onUpdateBestTimeAttack,
}) => {
  const [quizType, setQuizType] = useState<QuizType>('location');
  const [scope, setScope] = useState<string>(
    difficulty === 'kids' ? 'provinces' : difficulty === 'explorer' ? 'gangwon' : 'all-regions'
  );
  const [capitalZoom, setCapitalZoom] = useState(false);

  const [questions, setQuestions] = useState<QuizTarget[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'hint'; text: string } | null>(
    null
  );
  const [flash, setFlash] = useState<{ id: string; type: 'correct' | 'wrong' } | null>(null);
  const [finished, setFinished] = useState(false);
  const [textAnswer, setTextAnswer] = useState('');
  const [timeLeft, setTimeLeft] = useState(60);
  const [timerActive, setTimerActive] = useState(false);

  // Sync default scope when difficulty changes (unless pinned target is active)
  useEffect(() => {
    if (pinnedTargetId) return;
    if (difficulty === 'kids') setScope('provinces');
    else if (difficulty === 'explorer') setScope('gangwon');
    else setScope('all-regions');
  }, [difficulty, pinnedTargetId]);

  // Build candidate pool based on scope
  const pool: QuizTarget[] = useMemo(() => {
    const provTargets: QuizTarget[] = KOREA_MAP_DATA.provinces.map((p) => {
      const k = getProvinceKnowledge(p.id);
      const spec = k?.specialties[0];
      const lm = k?.landmarks[0];
      return {
        id: p.id,
        label: p.shortName,
        fullName: p.name,
        provinceId: p.id,
        provinceName: p.name,
        cx: p.cx,
        cy: p.cy,
        isJeju: p.id === 'jeju',
        clueText: `${spec ? `${spec.icon} ${spec.name}` : '특산물'}와(과) "${lm?.name || '명소'}"(으)로 유명한 곳은 어디일까요?`,
        specialtyNames: k?.specialties.map((s) => s.name) || [],
      };
    });

    const regionTargets: QuizTarget[] = KOREA_MAP_DATA.regions.map((r) => {
      const k = getRegionKnowledge(r);
      const spec = k.specialties[0];
      const lm = k.landmarks[0];
      return {
        id: r.id,
        label: r.displayName,
        fullName: r.fullName,
        provinceId: r.provinceId,
        provinceName: r.provinceName,
        cx: r.cx,
        cy: r.cy,
        isJeju: r.isJejuInset,
        clueText: `${spec ? `${spec.icon} ${spec.name}` : '특산물'}와(과) "${lm?.name || '명소'}"(이)가 유명한 곳은 어디일까요?`,
        specialtyNames: k.specialties.map((s) => s.name),
      };
    });

    if (quizType === 'wrong-review') {
      const wrongIds = Object.entries(progress.wrongCounts)
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => id);
      const allMap = new Map([...provTargets, ...regionTargets].map((t) => [t.id, t]));
      return wrongIds.map((id) => allMap.get(id)).filter((x): x is QuizTarget => Boolean(x));
    }

    if (scope === 'provinces') return provTargets;
    if (scope === 'all-regions') return regionTargets;
    return regionTargets.filter((r) => r.provinceId === scope);
  }, [scope, quizType, progress.wrongCounts]);

  const startSession = (
    nextType: QuizType = quizType,
    nextPool: QuizTarget[] = pool,
    forceSingleTargetId?: string | null
  ) => {
    setFinished(false);
    setScore(0);
    setCombo(0);
    setHintLevel(0);
    setFeedback(null);
    setFlash(null);
    setTextAnswer('');
    setCurrentIndex(0);

    if (forceSingleTargetId) {
      const allProv = KOREA_MAP_DATA.provinces.find((p) => p.id === forceSingleTargetId);
      const allReg = KOREA_MAP_DATA.regions.find((r) => r.id === forceSingleTargetId);
      if (allProv) {
        setScope('provinces');
        const k = getProvinceKnowledge(allProv.id);
        const item: QuizTarget = {
          id: allProv.id,
          label: allProv.shortName,
          fullName: allProv.name,
          provinceId: allProv.id,
          provinceName: allProv.name,
          cx: allProv.cx,
          cy: allProv.cy,
          isJeju: allProv.id === 'jeju',
          clueText: `${k.specialties[0]?.icon} ${k.specialties[0]?.name}와(과) "${k.landmarks[0]?.name}"(으)로 유명한 곳은?`,
          specialtyNames: k.specialties.map((s) => s.name),
        };
        setQuizType('clue');
        setQuestions([item]);
        return;
      } else if (allReg) {
        setScope(allReg.provinceId);
        const k = getRegionKnowledge(allReg);
        const item: QuizTarget = {
          id: allReg.id,
          label: allReg.displayName,
          fullName: allReg.fullName,
          provinceId: allReg.provinceId,
          provinceName: allReg.provinceName,
          cx: allReg.cx,
          cy: allReg.cy,
          isJeju: allReg.isJejuInset,
          clueText: `${k.specialties[0]?.icon} ${k.specialties[0]?.name}와(과) "${k.landmarks[0]?.name}"(이)가 유명한 곳은?`,
          specialtyNames: k.specialties.map((s) => s.name),
        };
        setQuizType('clue');
        setQuestions([item]);
        return;
      }
    }

    const totalCount = nextType === 'timeattack' ? Math.min(40, nextPool.length) : Math.min(10, nextPool.length);
    const picked = shuffle(nextPool).slice(0, totalCount);
    setQuestions(picked);

    if (nextType === 'timeattack') {
      setTimeLeft(60);
      setTimerActive(true);
    } else {
      setTimerActive(false);
    }
  };

  // Handle pinned mini-quiz from Explore Info Panel
  useEffect(() => {
    if (pinnedTargetId) {
      startSession('clue', pool, pinnedTargetId);
      onClearPinnedTarget?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinnedTargetId]);

  // Auto-start when quizType or scope changes
  useEffect(() => {
    if (pinnedTargetId) return;
    startSession(quizType, pool, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizType, scope]);

  // Countdown for Time Attack
  useEffect(() => {
    if (!timerActive || finished) return;
    if (timeLeft <= 0) {
      setTimerActive(false);
      setFinished(true);
      onUpdateBestTimeAttack(score);
      playFanfareSound(soundEnabled);
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timerActive, timeLeft, finished, score, onUpdateBestTimeAttack, soundEnabled]);

  const currentQuestion = questions[currentIndex] || null;

  // Speak prompt automatically in Kids mode or when TTS is on
  useEffect(() => {
    if (!currentQuestion || finished || !ttsEnabled) return;
    if (quizType === 'location' || quizType === 'timeattack' || quizType === 'wrong-review') {
      speakKorean(`${currentQuestion.fullName}, 지도에서 어디에 있을까요?`, true);
    } else if (quizType === 'clue') {
      speakKorean(currentQuestion.clueText, true);
    } else if (quizType === 'name') {
      speakKorean('주황색으로 반짝이는 이 지역의 이름은 무엇일까요?', true);
    }
  }, [currentIndex, currentQuestion, finished, quizType, ttsEnabled]);

  // Multiple choices for 'name' quiz
  const nameChoices = useMemo(() => {
    if (!currentQuestion || quizType !== 'name') return [];
    const choiceCount = difficulty === 'kids' ? 3 : 4;
    const distractors = shuffle(pool.filter((p) => p.id !== currentQuestion.id)).slice(
      0,
      choiceCount - 1
    );
    return shuffle([currentQuestion, ...distractors]);
  }, [currentQuestion, quizType, pool, difficulty]);

  const advanceQuestion = (wasCorrect: boolean, nextScore: number) => {
    window.setTimeout(() => {
      setFlash(null);
      if (currentIndex + 1 >= questions.length) {
        setFinished(true);
        setTimerActive(false);
        if (quizType === 'timeattack') onUpdateBestTimeAttack(nextScore);
        playFanfareSound(soundEnabled);
      } else {
        setCurrentIndex((i) => i + 1);
        setHintLevel(0);
        setTextAnswer('');
        if (wasCorrect) setFeedback(null);
      }
    }, 850);
  };

  const handleCorrect = () => {
    if (!currentQuestion) return;
    const nextScore = score + 1;
    setScore(nextScore);
    setCombo((c) => c + 1);
    setFlash({ id: currentQuestion.id, type: 'correct' });
    setFeedback({
      type: 'success',
      text: `정답이에요! 🎉 ${currentQuestion.fullName} 스탬프와 특산물 스티커를 획득했어요!`,
    });
    playCorrectSound(soundEnabled);
    if (ttsEnabled) speakKorean(`정답! ${currentQuestion.fullName}이에요!`, true);
    onRecordResult(currentQuestion.id, true, currentQuestion.specialtyNames);
    advanceQuestion(true, nextScore);
  };

  const handleWrongMapClick = (clicked: { id: string; name: string; cx: number; cy: number }) => {
    if (!currentQuestion) return;
    setCombo(0);
    setFlash({ id: clicked.id, type: 'wrong' });
    const dirHint = getDirectionHint(
      clicked.cx,
      clicked.cy,
      currentQuestion.cx,
      currentQuestion.cy,
      currentQuestion.isJeju
    );
    const msg = `방금 누른 곳은 "${clicked.name}"이에요. ${dirHint}`;
    setFeedback({ type: 'error', text: msg });
    playWrongSound(soundEnabled);
    if (ttsEnabled) speakKorean(msg, true);
    onRecordResult(currentQuestion.id, false);
    window.setTimeout(() => setFlash(null), 650);
  };

  const handleMapSelectProvince = (prov: ProvincePathData) => {
    if (!currentQuestion || finished || quizType === 'name') return;
    if (prov.id === currentQuestion.id) {
      handleCorrect();
    } else {
      handleWrongMapClick({ id: prov.id, name: prov.name, cx: prov.cx, cy: prov.cy });
    }
  };

  const handleMapSelectRegion = (reg: RegionPathData) => {
    if (!currentQuestion || finished || quizType === 'name') return;
    if (reg.id === currentQuestion.id) {
      handleCorrect();
    } else {
      handleWrongMapClick({ id: reg.id, name: reg.fullName, cx: reg.cx, cy: reg.cy });
    }
  };

  const handleChoiceSelect = (choice: QuizTarget) => {
    if (!currentQuestion || finished) return;
    if (choice.id === currentQuestion.id) {
      handleCorrect();
    } else {
      setCombo(0);
      playWrongSound(soundEnabled);
      setFeedback({
        type: 'error',
        text: `아쉬워요! 선택한 곳은 ${choice.fullName}이에요. 다시 한번 살펴볼까요?`,
      });
      onRecordResult(currentQuestion.id, false);
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || !textAnswer.trim()) return;
    const normalized = textAnswer.trim().replace(/\s+/g, '');
    const accepted = [
      currentQuestion.label.replace(/\s+/g, ''),
      currentQuestion.fullName.replace(/\s+/g, ''),
      currentQuestion.fullName.replace(/(특별시|광역시|특별자치시|특별자치도|도|시|군)$/, ''),
    ];
    if (accepted.includes(normalized)) {
      handleCorrect();
    } else {
      setCombo(0);
      playWrongSound(soundEnabled);
      setFeedback({
        type: 'error',
        text: `"${textAnswer}"은(는) 아니에요! 힌트를 보거나 다시 입력해보세요.`,
      });
      onRecordResult(currentQuestion.id, false);
    }
  };

  const handleUseHint = () => {
    if (!currentQuestion) return;
    const maxHint = difficulty === 'kids' ? 3 : 2;
    const nextLevel = Math.min(maxHint, hintLevel + 1);
    setHintLevel(nextLevel);
    if (nextLevel === 1) {
      setFeedback({
        type: 'hint',
        text: `💡 1단계 힌트: "${currentQuestion.provinceName}" 구역을 잘 살펴보세요!`,
      });
    } else if (nextLevel === 2) {
      setFeedback({
        type: 'hint',
        text: `💡 2단계 힌트: ${currentQuestion.clueText}`,
      });
    } else {
      setFeedback({
        type: 'hint',
        text: `💡 3단계 힌트: 지도에서 반짝반짝 빛나는 곳을 눌러보세요!`,
      });
    }
  };

  const isProvinceGranularity =
    quizType === 'wrong-review'
      ? currentQuestion
        ? KOREA_MAP_DATA.provinces.some((p) => p.id === currentQuestion.id)
        : true
      : scope === 'provinces';

  const focusedProvId =
    !isProvinceGranularity && scope !== 'all-regions' && quizType !== 'wrong-review' ? scope : null;

  return (
    <div>
      {/* Quiz Mode Selector Strip */}
      <div
        className="panel-card"
        style={{ marginBottom: 16, padding: '12px 16px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}
      >
        <div className="toolbar-group">
          {QUIZ_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`chip-btn ${quizType === m.id ? 'active' : ''}`}
              onClick={() => setQuizType(m.id)}
            >
              <span>{m.icon}</span> {m.title}
            </button>
          ))}
        </div>

        {quizType !== 'wrong-review' && (
          <div className="toolbar-group">
            <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              출제 범위:
            </label>
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                setCapitalZoom(false);
              }}
              className="text-input"
              style={{ width: 'auto', padding: '6px 10px', fontSize: '0.84rem' }}
            >
              <option value="provinces">17개 광역시·도 (새싹 추천)</option>
              <option value="all-regions">전국 163개 시·군 전체 (마스터)</option>
              <optgroup label="도별 시·군 집중 퀴즈">
                {KOREA_MAP_DATA.provinces
                  .filter((p) =>
                    KOREA_MAP_DATA.regions.filter((r) => r.provinceId === p.id).length > 1
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} 시·군
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>
        )}
      </div>

      <div className="workspace-grid">
        {/* Left: Interactive Quiz Map */}
        <div className="map-stage-card">
          <div className="map-toolbar">
            <div className="toolbar-group">
              <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                {quizType === 'timeattack'
                  ? '⏱️ 백지도 타임어택 진행 중'
                  : isProvinceGranularity
                    ? '🗺️ 17개 광역시·도 지도'
                    : focusedProvId
                      ? `🗺️ ${KOREA_MAP_DATA.provinces.find((p) => p.id === focusedProvId)?.name} 확대 지도`
                      : '🗺️ 전국 163개 시·군 지도'}
              </span>
            </div>
            {!focusedProvId && !isProvinceGranularity && (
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
            granularity={isProvinceGranularity ? 'province' : 'region'}
            focusedProvinceId={focusedProvId}
            capitalZoom={capitalZoom}
            visualTheme={quizType === 'timeattack' ? 'blank' : visualTheme}
            hideLabels={true}
            highlightTargetId={quizType === 'name' && currentQuestion ? currentQuestion.id : null}
            hintProvinceId={hintLevel >= 1 && currentQuestion ? currentQuestion.provinceId : null}
            hintPulseId={hintLevel >= 3 && currentQuestion ? currentQuestion.id : null}
            flashFeedback={flash}
            onSelectProvince={handleMapSelectProvince}
            onSelectRegion={handleMapSelectRegion}
          />
        </div>

        {/* Right: Quiz Control & Question Panel */}
        <div className="panel-card">
          <div className="panel-body">
            {/* Stats Strip */}
            <div className="stat-strip">
              <div className="stat-tile">
                <div className="stat-value">
                  {score} / {questions.length}
                </div>
                <div className="stat-label">정답 수</div>
              </div>
              <div className="stat-tile">
                <div className="stat-value">
                  <Zap size={16} style={{ verticalAlign: '-2px', color: '#ea580c' }} /> {combo}
                </div>
                <div className="stat-label">연속 콤보</div>
              </div>
              <div className="stat-tile">
                <div className="stat-value">
                  {quizType === 'timeattack' ? (
                    <>
                      <Timer size={16} style={{ verticalAlign: '-2px', color: '#dc2626' }} />{' '}
                      {timeLeft}초
                    </>
                  ) : (
                    <>
                      <Trophy size={16} style={{ verticalAlign: '-2px', color: '#d97706' }} />{' '}
                      {progress.bestTimeAttack}
                    </>
                  )}
                </div>
                <div className="stat-label">
                  {quizType === 'timeattack' ? '남은 시간' : '타임어택 최고'}
                </div>
              </div>
            </div>

            {/* Empty Wrong Note State */}
            {quizType === 'wrong-review' && questions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 12px' }}>
                <CheckCircle2 size={44} color="#16a34a" style={{ marginBottom: 10 }} />
                <h3 style={{ margin: '0 0 8px' }}>틀린 문제가 아직 없어요!</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  다른 퀴즈를 풀다가 틀린 지역이 생기면 이곳에 자동으로 모여 집중 복습할 수 있어요.
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setQuizType('location')}
                >
                  위치 맞히기 퀴즈 시작하기
                </button>
              </div>
            ) : finished ? (
              /* Finished Summary */
              <div style={{ textAlign: 'center', padding: '24px 8px' }}>
                <div style={{ fontSize: '3rem', marginBottom: 8 }}>🏆</div>
                <h3 className="info-title" style={{ marginBottom: 8 }}>
                  퀴즈 완료! 참 잘했어요!
                </h3>
                <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
                  총 <strong>{questions.length}문제</strong> 중 <strong>{score}문제</strong>를
                  맞혔어요!
                </p>
                <div className="action-row" style={{ justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => startSession(quizType, pool, null)}
                  >
                    <RotateCcw size={16} /> 새 문제로 다시 도전
                  </button>
                </div>
              </div>
            ) : currentQuestion ? (
              /* Active Question */
              <div>
                <div className="quiz-question-box">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}
                  >
                    <span className="quiz-prompt-label">
                      문제 {currentIndex + 1} / {questions.length}
                    </span>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() =>
                        speakKorean(
                          quizType === 'clue'
                            ? currentQuestion.clueText
                            : quizType === 'name'
                              ? '주황색으로 반짝이는 이 지역은 어디일까요?'
                              : `${currentQuestion.fullName}, 지도에서 찾아보세요!`,
                          true
                        )
                      }
                    >
                      <Volume2 size={14} /> 다시 듣기
                    </button>
                  </div>

                  {quizType === 'clue' ? (
                    <p className="quiz-prompt-main" style={{ fontSize: '1.25rem' }}>
                      {currentQuestion.clueText}
                    </p>
                  ) : quizType === 'name' ? (
                    <p className="quiz-prompt-main">
                      지도에서 주황색으로 빛나는 이 지역은 어디일까요?
                    </p>
                  ) : (
                    <p className="quiz-prompt-main">
                      &ldquo;{currentQuestion.fullName}&rdquo;을(를) 지도에서 눌러보세요!
                    </p>
                  )}
                </div>

                {/* Answer Controls for 'name' mode */}
                {quizType === 'name' && (
                  <div>
                    {difficulty === 'master' ? (
                      <form onSubmit={handleTextSubmit} style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="text"
                          className="text-input"
                          placeholder="지역 이름을 입력하세요 (예: 강릉, 경주, 제주)"
                          value={textAnswer}
                          onChange={(e) => setTextAnswer(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="btn-primary" style={{ whiteSpace: 'nowrap' }}>
                          제출
                        </button>
                      </form>
                    ) : (
                      <div className="quiz-choices">
                        {nameChoices.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            className="choice-btn"
                            onClick={() => handleChoiceSelect(ch)}
                          >
                            {ch.fullName}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Hint & Skip Controls */}
                <div className="action-row">
                  <button type="button" className="btn-secondary" onClick={handleUseHint}>
                    <Lightbulb size={16} /> 힌트 보기 ({hintLevel}/
                    {difficulty === 'kids' ? 3 : 2})
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setFeedback({
                        type: 'hint',
                        text: `정답은 "${currentQuestion.fullName}"이었어요! 다음 문제로 넘어갑니다.`,
                      });
                      setFlash({ id: currentQuestion.id, type: 'correct' });
                      onRecordResult(currentQuestion.id, false);
                      advanceQuestion(false, score);
                    }}
                  >
                    <AlertCircle size={16} /> 정답 보고 넘어가기
                  </button>
                </div>

                {feedback && (
                  <div className={`feedback-banner ${feedback.type}`}>{feedback.text}</div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
