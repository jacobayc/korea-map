import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  HelpCircle,
  Map as MapIcon,
  Palette,
  Puzzle,
  Search,
  Users,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import { KoreaMapSVG, KOREA_MAP_DATA } from './components/KoreaMapSVG';
import { RegionInfoPanel } from './components/RegionInfoPanel';
import { QuizHub } from './components/QuizHub';
import { PuzzleMode } from './components/PuzzleMode';
import { PassportCollection } from './components/PassportCollection';
import { FamilyMode } from './components/FamilyMode';
import { getProvinceKnowledge, getRegionKnowledge } from './data/regionKnowledge';
import type {
  AppTab,
  DifficultyMode,
  MapFilterTheme,
  MapVisualTheme,
  ProvincePathData,
  RegionPathData,
  TravelRecord,
  UserProgress,
} from './types/map';
import { DEFAULT_PROGRESS, loadProgress, saveProgress } from './utils/storage';
import { speakKorean, stopSpeaking } from './utils/speech';

const FILTER_OPTIONS: { id: MapFilterTheme; label: string }[] = [
  { id: 'all', label: '전체 보기' },
  { id: 'food', label: '🍱 먹거리 지도' },
  { id: 'sea', label: '🌊 바다' },
  { id: 'inland', label: '⛰️ 내륙' },
  { id: 'mountain', label: '🏔️ 산·자연' },
  { id: 'history', label: '🏛️ 역사·유산' },
  { id: 'island', label: '🏝️ 섬' },
];

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('explore');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('kids');
  const [visualTheme, setVisualTheme] = useState<MapVisualTheme>('color');
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Explore state
  const [focusedProvinceId, setFocusedProvinceId] = useState<string | null>(null);
  const [capitalZoom, setCapitalZoom] = useState<boolean>(false);
  const [filterTheme, setFilterTheme] = useState<MapFilterTheme>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProvinceId, setSelectedProvinceId] = useState<string>('seoul');
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);

  // Quiz pin target (from Info Panel "이 지역 바로 퀴즈")
  const [pinnedQuizTargetId, setPinnedQuizTargetId] = useState<string | null>(null);

  // User progress (LocalStorage persisted)
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Switch difficulty presets smoothly
  const handleChangeDifficulty = (next: DifficultyMode) => {
    setDifficulty(next);
    setFocusedProvinceId(null);
    setCapitalZoom(false);
    if (next === 'kids') {
      setTtsEnabled(true);
      setSelectedRegionId(null);
    } else if (next === 'master') {
      setTtsEnabled(false);
      if (!selectedRegionId) setSelectedRegionId('seoul-main');
    }
  };

  // Mark region/province as stamped & collect stickers
  const addStamp = (id: string, specialtyNames: string[] = []) => {
    setProgress((prev) => {
      const nextStamped = prev.stampedIds.includes(id)
        ? prev.stampedIds
        : [...prev.stampedIds, id];
      const newStickers = specialtyNames.map((n) => `${id}:${n}`);
      const mergedStickers = Array.from(new Set([...prev.collectedStickers, ...newStickers]));
      return {
        ...prev,
        stampedIds: nextStamped,
        collectedStickers: mergedStickers,
      };
    });
  };

  const handleRecordQuizResult = (id: string, isCorrect: boolean, specialtyNames: string[] = []) => {
    setProgress((prev) => {
      const nextWrong = { ...prev.wrongCounts };
      if (isCorrect) {
        if (nextWrong[id]) {
          nextWrong[id] = Math.max(0, nextWrong[id] - 1);
          if (nextWrong[id] === 0) delete nextWrong[id];
        }
      } else {
        nextWrong[id] = (nextWrong[id] || 0) + 1;
      }

      const nextStamped =
        isCorrect && !prev.stampedIds.includes(id)
          ? [...prev.stampedIds, id]
          : prev.stampedIds;

      const nextStickers = isCorrect
        ? Array.from(
            new Set([...prev.collectedStickers, ...specialtyNames.map((n) => `${id}:${n}`)])
          )
        : prev.collectedStickers;

      return {
        ...prev,
        stampedIds: nextStamped,
        collectedStickers: nextStickers,
        wrongCounts: nextWrong,
      };
    });
  };

  const handleSaveTravel = (id: string, record: TravelRecord) => {
    setProgress((prev) => {
      const nextLog = { ...prev.travelLog };
      if (!record.visited) {
        delete nextLog[id];
      } else {
        nextLog[id] = record;
      }
      return { ...prev, travelLog: nextLog };
    });
  };

  const handleCompletePuzzle = (puzzleScope: string, placedIds: string[]) => {
    setProgress((prev) => ({
      ...prev,
      puzzlesCompleted: prev.puzzlesCompleted.includes(puzzleScope)
        ? prev.puzzlesCompleted
        : [...prev.puzzlesCompleted, puzzleScope],
      stampedIds: Array.from(new Set([...prev.stampedIds, ...placedIds])),
    }));
  };

  const handleUpdateBestTimeAttack = (score: number) => {
    setProgress((prev) => ({
      ...prev,
      bestTimeAttack: Math.max(prev.bestTimeAttack, score),
    }));
  };

  // Determine map granularity in Explore mode
  const exploreGranularity: 'province' | 'region' =
    difficulty === 'master' || focusedProvinceId !== null || capitalZoom ? 'region' : 'province';

  const handleSelectProvince = (prov: ProvincePathData) => {
    setSelectedProvinceId(prov.id);
    setSelectedRegionId(null);
    const k = getProvinceKnowledge(prov.id);
    addStamp(prov.id, k ? [k.specialties[0]?.name].filter(Boolean) : []);
    if (ttsEnabled) {
      speakKorean(`여기는 ${prov.name}예요! ${k?.kidsDesc || ''}`, true);
    }
  };

  const handleSelectRegion = (reg: RegionPathData) => {
    setSelectedRegionId(reg.id);
    setSelectedProvinceId(reg.provinceId);
    const k = getRegionKnowledge(reg);
    addStamp(reg.id, k ? [k.specialties[0]?.name].filter(Boolean) : []);
    if (ttsEnabled) {
      speakKorean(`여기는 ${reg.provinceName} ${reg.fullName}이에요!`, true);
    }
  };

  // Search suggestions across provinces & regions
  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    const provMatches = KOREA_MAP_DATA.provinces
      .filter((p) => p.name.includes(q) || p.shortName.includes(q))
      .map((p) => ({ id: p.id, label: p.name, sub: p.macro, isProvince: true, provId: p.id }));
    const regMatches = KOREA_MAP_DATA.regions
      .filter((r) => r.fullName.includes(q) || r.displayName.includes(q))
      .map((r) => ({
        id: r.id,
        label: r.fullName,
        sub: r.provinceName,
        isProvince: false,
        provId: r.provinceId,
      }));
    return [...provMatches, ...regMatches].slice(0, 7);
  }, [searchQuery]);

  // Active detail panel data
  const activeDetail = useMemo(() => {
    if (exploreGranularity === 'region' && selectedRegionId) {
      const reg = KOREA_MAP_DATA.regions.find((r) => r.id === selectedRegionId);
      if (reg) {
        return {
          id: reg.id,
          title: reg.fullName,
          subtitle: reg.provinceName,
          macroRegion: reg.macro,
          isProvince: false,
          canDrillDown: false,
          knowledge: getRegionKnowledge(reg),
        };
      }
    }
    const prov =
      KOREA_MAP_DATA.provinces.find((p) => p.id === selectedProvinceId) ||
      KOREA_MAP_DATA.provinces[0];
    const childCount = KOREA_MAP_DATA.regions.filter((r) => r.provinceId === prov.id).length;
    return {
      id: prov.id,
      title: prov.name,
      subtitle: childCount > 1 ? `세부 지역 ${childCount}곳` : '광역시·특별자치시',
      macroRegion: prov.macro,
      isProvince: true,
      canDrillDown: childCount > 1,
      knowledge: getProvinceKnowledge(prov.id),
    };
  }, [exploreGranularity, selectedRegionId, selectedProvinceId]);

  const visitedIds = useMemo(
    () =>
      Object.entries(progress.travelLog)
        .filter(([, rec]) => rec.visited)
        .map(([id]) => id),
    [progress.travelLog]
  );

  const handleJumpToExplore = (id: string, isProvince: boolean) => {
    setActiveTab('explore');
    if (isProvince) {
      setFocusedProvinceId(null);
      setCapitalZoom(false);
      setSelectedProvinceId(id);
      setSelectedRegionId(null);
      if (difficulty === 'master') setDifficulty('explorer');
    } else {
      const reg = KOREA_MAP_DATA.regions.find((r) => r.id === id);
      if (reg) {
        setFocusedProvinceId(reg.provinceId);
        setCapitalZoom(false);
        setSelectedProvinceId(reg.provinceId);
        setSelectedRegionId(reg.id);
      }
    }
  };

  return (
    <div className="app-shell">
      {/* Top Header */}
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-group">
            <div className="brand-logo" aria-hidden="true">
              🗺️
            </div>
            <div>
              <h1 className="brand-title">방방곡곡 지도 탐험대</h1>
              <p className="brand-subtitle">
                최신 대한민국 17개 광역시·도 · 163개 시·군 학습 앱 (군위 대구 편입 반영)
              </p>
            </div>
          </div>

          <div className="header-controls">
            {/* Difficulty Switcher */}
            <div className="difficulty-switcher" role="group" aria-label="난이도 선택">
              <button
                type="button"
                className={`diff-btn kids ${difficulty === 'kids' ? 'active' : ''}`}
                onClick={() => handleChangeDifficulty('kids')}
              >
                🌱 새싹 (유치원)
              </button>
              <button
                type="button"
                className={`diff-btn ${difficulty === 'explorer' ? 'active' : ''}`}
                onClick={() => handleChangeDifficulty('explorer')}
              >
                🧭 탐험가 (도별)
              </button>
              <button
                type="button"
                className={`diff-btn master ${difficulty === 'master' ? 'active' : ''}`}
                onClick={() => handleChangeDifficulty('master')}
              >
                🎓 마스터 (성인)
              </button>
            </div>

            {/* Visual Theme Toggle */}
            <button
              type="button"
              className={`icon-toggle-btn ${visualTheme === 'blank' ? 'active' : ''}`}
              onClick={() => setVisualTheme((t) => (t === 'color' ? 'blank' : 'color'))}
              title="컬러 지도와 흑백 백지도 전환"
            >
              <Palette size={15} />
              {visualTheme === 'color' ? '컬러 지도' : '백지도'}
            </button>

            {/* TTS & Sound Toggle */}
            <button
              type="button"
              className={`icon-toggle-btn ${ttsEnabled ? 'active' : ''}`}
              onClick={() => {
                if (ttsEnabled) stopSpeaking();
                setTtsEnabled((v) => !v);
                setSoundEnabled((v) => !v);
              }}
              title="음성 안내 및 효과음 켜기/끄기"
            >
              {ttsEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {ttsEnabled ? '소리 켜짐' : '소리 꺼짐'}
            </button>
          </div>
        </div>
      </header>

      {/* Tab Navigation */}
      <nav className="nav-bar" aria-label="주요 메뉴">
        <div className="nav-inner">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'explore' ? 'active' : ''}`}
            onClick={() => setActiveTab('explore')}
          >
            <Compass size={17} /> 지도 탐험
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'quiz' ? 'active' : ''}`}
            onClick={() => setActiveTab('quiz')}
          >
            <HelpCircle size={17} /> 퀴즈 도전
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'puzzle' ? 'active' : ''}`}
            onClick={() => setActiveTab('puzzle')}
          >
            <Puzzle size={17} /> 지도 퍼즐
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'passport' ? 'active' : ''}`}
            onClick={() => setActiveTab('passport')}
          >
            <BookOpen size={17} /> 여권 · 도감 · 여행
            <span className="nav-badge">{progress.stampedIds.length}</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'family' ? 'active' : ''}`}
            onClick={() => setActiveTab('family')}
          >
            <Users size={17} /> 가족 2인 대결
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="app-main">
        {activeTab === 'explore' && (
          <div className="workspace-grid">
            {/* Left: Interactive Map Stage */}
            <div className="map-stage-card">
              <div className="map-toolbar">
                <div className="toolbar-group">
                  {(focusedProvinceId || capitalZoom) && (
                    <button
                      type="button"
                      className="chip-btn active"
                      onClick={() => {
                        setFocusedProvinceId(null);
                        setCapitalZoom(false);
                        setSelectedRegionId(null);
                      }}
                    >
                      <ArrowLeft size={14} /> 전체 지도로 돌아가기
                    </button>
                  )}
                  <button
                    type="button"
                    className={`chip-btn ${capitalZoom ? 'active' : ''}`}
                    onClick={() => {
                      setFocusedProvinceId(null);
                      setCapitalZoom((z) => !z);
                    }}
                  >
                    <ZoomIn size={14} /> 수도권 확대
                  </button>
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => {
                      if (exploreGranularity === 'province') {
                        setDifficulty('master');
                      } else {
                        setFocusedProvinceId(null);
                        setCapitalZoom(false);
                        setDifficulty('kids');
                        setSelectedRegionId(null);
                      }
                    }}
                  >
                    <MapIcon size={14} />
                    {exploreGranularity === 'province' ? '163개 시·군 보기' : '17개 광역시·도 보기'}
                  </button>
                </div>

                {/* Quick Region Search */}
                <div style={{ position: 'relative', minWidth: 180 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Search size={14} color="var(--text-muted)" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="지역 검색 (예: 강릉, 군위)"
                      className="text-input"
                      style={{ padding: '5px 10px', fontSize: '0.82rem' }}
                    />
                  </div>
                  {searchResults.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        right: 0,
                        left: 0,
                        marginTop: 4,
                        background: '#fff',
                        border: '1px solid var(--border-strong)',
                        borderRadius: 12,
                        boxShadow: 'var(--shadow-lg)',
                        zIndex: 30,
                        overflow: 'hidden',
                      }}
                    >
                      {searchResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => {
                            handleJumpToExplore(res.id, res.isProvince);
                            setSearchQuery('');
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '8px 12px',
                            border: 'none',
                            borderBottom: '1px solid var(--border-light)',
                            background: '#fff',
                            fontSize: '0.84rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                          }}
                        >
                          <strong>{res.label}</strong>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>
                            {res.sub}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Theme Filters */}
              <div className="map-filter-strip">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`chip-btn ${opt.id === 'food' ? 'warm' : ''} ${
                      filterTheme === opt.id ? 'active' : ''
                    }`}
                    onClick={() => setFilterTheme(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <KoreaMapSVG
                granularity={exploreGranularity}
                focusedProvinceId={focusedProvinceId}
                capitalZoom={capitalZoom}
                visualTheme={visualTheme}
                filterTheme={filterTheme}
                selectedId={
                  exploreGranularity === 'region' ? selectedRegionId : selectedProvinceId
                }
                stampedIds={progress.stampedIds}
                visitedIds={visitedIds}
                onSelectProvince={handleSelectProvince}
                onSelectRegion={handleSelectRegion}
              />
            </div>

            {/* Right: Region Info Card */}
            <RegionInfoPanel
              id={activeDetail.id}
              title={activeDetail.title}
              subtitle={activeDetail.subtitle}
              macroRegion={activeDetail.macroRegion}
              isProvince={activeDetail.isProvince}
              canDrillDown={activeDetail.canDrillDown}
              difficulty={difficulty}
              knowledge={activeDetail.knowledge}
              isStamped={progress.stampedIds.includes(activeDetail.id)}
              travelRecord={progress.travelLog[activeDetail.id]}
              ttsEnabled={ttsEnabled}
              onDrillDown={() => {
                setFocusedProvinceId(activeDetail.id);
                setCapitalZoom(false);
                const firstChild = KOREA_MAP_DATA.regions.find(
                  (r) => r.provinceId === activeDetail.id
                );
                if (firstChild) setSelectedRegionId(firstChild.id);
              }}
              onSaveTravel={handleSaveTravel}
              onStartMiniQuiz={(targetId) => {
                setPinnedQuizTargetId(targetId);
                setActiveTab('quiz');
              }}
              onCollectStickers={(id, names) => addStamp(id, names)}
            />
          </div>
        )}

        {activeTab === 'quiz' && (
          <QuizHub
            difficulty={difficulty}
            visualTheme={visualTheme}
            ttsEnabled={ttsEnabled}
            soundEnabled={soundEnabled}
            progress={progress}
            pinnedTargetId={pinnedQuizTargetId}
            onClearPinnedTarget={() => setPinnedQuizTargetId(null)}
            onRecordResult={handleRecordQuizResult}
            onUpdateBestTimeAttack={handleUpdateBestTimeAttack}
          />
        )}

        {activeTab === 'puzzle' && (
          <PuzzleMode
            ttsEnabled={ttsEnabled}
            soundEnabled={soundEnabled}
            onCompletePuzzle={handleCompletePuzzle}
          />
        )}

        {activeTab === 'passport' && (
          <PassportCollection
            progress={progress}
            onJumpToExplore={handleJumpToExplore}
            onResetProgress={() => setProgress(DEFAULT_PROGRESS)}
          />
        )}

        {activeTab === 'family' && (
          <FamilyMode
            visualTheme={visualTheme}
            ttsEnabled={ttsEnabled}
            soundEnabled={soundEnabled}
          />
        )}
      </main>
    </div>
  );
}

export default App;
