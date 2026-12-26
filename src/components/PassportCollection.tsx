import React, { useMemo, useState } from 'react';
import { Award, Heart, Map as MapIcon, RotateCcw, Sparkles, AlertTriangle } from 'lucide-react';
import { KoreaMapSVG, KOREA_MAP_DATA } from './KoreaMapSVG';
import { PROVINCE_KNOWLEDGE } from '../data/provinceKnowledge';
import type { UserProgress } from '../types/map';

interface PassportCollectionProps {
  progress: UserProgress;
  onJumpToExplore: (id: string, isProvince: boolean) => void;
  onResetProgress: () => void;
}

export const PassportCollection: React.FC<PassportCollectionProps> = ({
  progress,
  onJumpToExplore,
  onResetProgress,
}) => {
  const [subTab, setSubTab] = useState<'passport' | 'stickers' | 'travel' | 'wrong'>('passport');
  const [mapLevel, setMapLevel] = useState<'province' | 'region'>('province');

  const stampedProvCount = useMemo(
    () => KOREA_MAP_DATA.provinces.filter((p) => progress.stampedIds.includes(p.id)).length,
    [progress.stampedIds]
  );

  const stampedRegCount = useMemo(
    () => KOREA_MAP_DATA.regions.filter((r) => progress.stampedIds.includes(r.id)).length,
    [progress.stampedIds]
  );

  const visitedEntries = useMemo(() => {
    const provMap = new Map(KOREA_MAP_DATA.provinces.map((p) => [p.id, p.name]));
    const regMap = new Map(KOREA_MAP_DATA.regions.map((r) => [r.id, r.fullName]));
    return Object.entries(progress.travelLog)
      .filter(([, rec]) => rec.visited)
      .map(([id, rec]) => ({
        id,
        name: provMap.get(id) || regMap.get(id) || id,
        isProvince: provMap.has(id),
        ...rec,
      }));
  }, [progress.travelLog]);

  const wrongEntries = useMemo(() => {
    const provMap = new Map(KOREA_MAP_DATA.provinces.map((p) => [p.id, p.name]));
    const regMap = new Map(KOREA_MAP_DATA.regions.map((r) => [r.id, r.fullName]));
    return Object.entries(progress.wrongCounts)
      .filter(([, cnt]) => cnt > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([id, count]) => ({
        id,
        name: provMap.get(id) || regMap.get(id) || id,
        isProvince: provMap.has(id),
        count,
      }));
  }, [progress.wrongCounts]);

  // All 17 province flagship specialty stickers
  const allProvinceStickers = useMemo(() => {
    return KOREA_MAP_DATA.provinces.flatMap((p) => {
      const k = PROVINCE_KNOWLEDGE[p.id];
      return (k?.specialties || []).slice(0, 2).map((spec) => ({
        key: `${p.id}:${spec.name}`,
        regionName: p.shortName,
        name: spec.name,
        icon: spec.icon,
        unlocked:
          progress.collectedStickers.includes(`${p.id}:${spec.name}`) ||
          progress.stampedIds.includes(p.id),
      }));
    });
  }, [progress.collectedStickers, progress.stampedIds]);

  const unlockedStickers = allProvinceStickers.filter((s) => s.unlocked).length;

  return (
    <div>
      {/* Sub-navigation */}
      <div
        className="panel-card"
        style={{
          marginBottom: 16,
          padding: '12px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div className="toolbar-group">
          <button
            type="button"
            className={`chip-btn ${subTab === 'passport' ? 'active' : ''}`}
            onClick={() => setSubTab('passport')}
          >
            <MapIcon size={14} /> 스탬프 여권 ({stampedProvCount}/17 광역)
          </button>
          <button
            type="button"
            className={`chip-btn ${subTab === 'stickers' ? 'active' : ''}`}
            onClick={() => setSubTab('stickers')}
          >
            <Sparkles size={14} /> 특산물 스티커 도감 ({unlockedStickers}/
            {allProvinceStickers.length})
          </button>
          <button
            type="button"
            className={`chip-btn warm ${subTab === 'travel' ? 'active' : ''}`}
            onClick={() => setSubTab('travel')}
          >
            <Heart size={14} /> 우리 가족 여행 지도 ({visitedEntries.length}곳)
          </button>
          <button
            type="button"
            className={`chip-btn ${subTab === 'wrong' ? 'active' : ''}`}
            onClick={() => setSubTab('wrong')}
          >
            <AlertTriangle size={14} /> 오답 노트 ({wrongEntries.length})
          </button>
        </div>

        <button
          type="button"
          className="chip-btn"
          onClick={() => {
            if (window.confirm('모든 스탬프, 스티커, 여행 기록을 초기화할까요?')) {
              onResetProgress();
            }
          }}
        >
          <RotateCcw size={13} /> 기록 초기화
        </button>
      </div>

      {subTab === 'passport' && (
        <div className="workspace-grid">
          <div className="map-stage-card">
            <div className="map-toolbar">
              <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                🎨 학습 완료한 지역만 알록달록 색칠돼요!
              </span>
              <div className="toolbar-group">
                <button
                  type="button"
                  className={`chip-btn ${mapLevel === 'province' ? 'active' : ''}`}
                  onClick={() => setMapLevel('province')}
                >
                  17개 광역시·도
                </button>
                <button
                  type="button"
                  className={`chip-btn ${mapLevel === 'region' ? 'active' : ''}`}
                  onClick={() => setMapLevel('region')}
                >
                  163개 시·군
                </button>
              </div>
            </div>
            <KoreaMapSVG
              granularity={mapLevel}
              visualTheme="color"
              colorByStamp={true}
              stampedIds={progress.stampedIds}
              visitedIds={visitedEntries.map((v) => v.id)}
              onSelectProvince={(p) => onJumpToExplore(p.id, true)}
              onSelectRegion={(r) => onJumpToExplore(r.id, false)}
            />
          </div>

          <div className="panel-card">
            <div className="panel-body">
              <h2 className="info-title" style={{ marginBottom: 14 }}>
                <Award size={22} style={{ verticalAlign: '-4px', color: '#d97706', marginRight: 6 }} />
                나의 대한민국 여권
              </h2>

              <div style={{ marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', fontWeight: 700 }}>
                  <span>17개 광역시·도 정복률</span>
                  <span>
                    {stampedProvCount} / 17 ({Math.round((stampedProvCount / 17) * 100)}%)
                  </span>
                </div>
                <div className="progress-bar-track">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${(stampedProvCount / 17) * 100}%` }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', fontWeight: 700 }}>
                  <span>전국 163개 시·군 정복률</span>
                  <span>
                    {stampedRegCount} / {KOREA_MAP_DATA.regions.length} (
                    {Math.round((stampedRegCount / KOREA_MAP_DATA.regions.length) * 100)}%)
                  </span>
                </div>
                <div className="progress-bar-track">
                  <div
                    className="progress-bar-fill"
                    style={{
                      width: `${(stampedRegCount / KOREA_MAP_DATA.regions.length) * 100}%`,
                    }}
                  />
                </div>
              </div>

              <div className="stat-strip">
                <div className="stat-tile">
                  <div className="stat-value">{progress.puzzlesCompleted.length}</div>
                  <div className="stat-label">완성한 퍼즐</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-value">{progress.bestTimeAttack}</div>
                  <div className="stat-label">타임어택 최고</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-value">{visitedEntries.length}</div>
                  <div className="stat-label">가본 곳</div>
                </div>
              </div>

              <div className="funfact-box">
                💡 <strong>팁:</strong> 탐험 모드에서 지역을 눌러 공부하거나 퀴즈를 맞히면
                자동으로 스탬프가 찍히고 여권 지도가 색칠됩니다!
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'stickers' && (
        <div className="panel-card">
          <div className="panel-body">
            <h2 className="info-title" style={{ marginBottom: 6 }}>
              🎁 특산물 스티커 도감
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: 0, marginBottom: 16 }}>
              지역 탐험에서 특산물 카드를 누르거나 퀴즈를 맞히면 스티커가 잠금 해제됩니다!
            </p>
            <div className="sticker-grid">
              {allProvinceStickers.map((st) => (
                <div key={st.key} className={`sticker-card ${st.unlocked ? '' : 'locked'}`}>
                  <div className="sticker-icon">{st.icon}</div>
                  <div className="sticker-name">{st.name}</div>
                  <div className="sticker-sub">
                    {st.regionName} {st.unlocked ? '· 획득 완료!' : '· 미획득'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'travel' && (
        <div className="panel-card">
          <div className="panel-body">
            <h2 className="info-title" style={{ marginBottom: 6 }}>
              ✈️ 우리 가족 여행 지도
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: 0, marginBottom: 16 }}>
              탐험 모드에서 &ldquo;우리 가족 가본 곳 체크&rdquo;를 눌러 다녀온 추억을 기록해 보세요.
            </p>
            {visitedEntries.length === 0 ? (
              <div className="desc-box" style={{ textAlign: 'center', padding: 28 }}>
                아직 기록된 여행지가 없어요. 탐험 모드에서 가족과 다녀온 지역을 선택해 체크해
                보세요!
              </div>
            ) : (
              <div className="landmark-list">
                {visitedEntries.map((item) => (
                  <div
                    key={item.id}
                    className="landmark-item"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div className="landmark-name">
                        ❤️ {item.name}{' '}
                        <span className="meta-pill warm" style={{ marginLeft: 6 }}>
                          {item.count}회 방문
                        </span>
                      </div>
                      <div className="landmark-summary">
                        {item.memo || '메모가 아직 없어요.'}{' '}
                        {item.lastDate ? `(${item.lastDate})` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => onJumpToExplore(item.id, item.isProvince)}
                    >
                      지도에서 보기
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'wrong' && (
        <div className="panel-card">
          <div className="panel-body">
            <h2 className="info-title" style={{ marginBottom: 6 }}>
              📝 자주 헷갈리는 지역 오답 노트
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: 0, marginBottom: 16 }}>
              퀴즈에서 틀렸던 지역을 한눈에 확인하고 클릭해서 다시 공부해 보세요.
            </p>
            {wrongEntries.length === 0 ? (
              <div className="desc-box" style={{ textAlign: 'center', padding: 28 }}>
                틀린 기록이 없어요! 아주 훌륭합니다 👏
              </div>
            ) : (
              <div className="landmark-list">
                {wrongEntries.map((item) => (
                  <div
                    key={item.id}
                    className="landmark-item"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <span className="landmark-name">{item.name}</span>
                      <span className="meta-pill" style={{ marginLeft: 8, color: '#dc2626' }}>
                        {item.count}회 오답
                      </span>
                    </div>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => onJumpToExplore(item.id, item.isProvince)}
                    >
                      복습하러 가기
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
