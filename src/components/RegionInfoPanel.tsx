import React, { useState } from 'react';
import {
  Volume2,
  MapPin,
  Sparkles,
  Heart,
  HelpCircle,
  ZoomIn,
  CheckCircle2,
  MessageCircle,
} from 'lucide-react';
import type { DifficultyMode, KnowledgeEntry, TravelRecord } from '../types/map';
import { speakKorean } from '../utils/speech';

interface RegionInfoPanelProps {
  id: string;
  title: string;
  subtitle: string;
  macroRegion: string;
  isProvince: boolean;
  canDrillDown: boolean;
  difficulty: DifficultyMode;
  knowledge: KnowledgeEntry;
  isStamped: boolean;
  travelRecord?: TravelRecord;
  ttsEnabled: boolean;
  onDrillDown?: () => void;
  onSaveTravel: (id: string, record: TravelRecord) => void;
  onStartMiniQuiz: (targetId: string, title: string) => void;
  onCollectStickers: (id: string, specialtyNames: string[]) => void;
}

export const RegionInfoPanel: React.FC<RegionInfoPanelProps> = ({
  id,
  title,
  subtitle,
  macroRegion,
  isProvince,
  canDrillDown,
  difficulty,
  knowledge,
  isStamped,
  travelRecord,
  ttsEnabled,
  onDrillDown,
  onSaveTravel,
  onStartMiniQuiz,
  onCollectStickers,
}) => {
  const [showTravelEditor, setShowTravelEditor] = useState(false);
  const [memoDraft, setMemoDraft] = useState(travelRecord?.memo || '');
  const [countDraft, setCountDraft] = useState(travelRecord?.count || 1);

  const isKids = difficulty === 'kids';
  const descText = isKids ? knowledge.kidsDesc : knowledge.generalDesc;

  const handleSpeakAll = () => {
    const specText = knowledge.specialties.map((s) => s.name).join(', ');
    speakKorean(`${title}. ${descText} 유명한 특산물은 ${specText} 등이 있어요.`, true);
  };

  const handleToggleVisited = () => {
    if (travelRecord?.visited) {
      setShowTravelEditor((prev) => !prev);
      setMemoDraft(travelRecord.memo || '');
      setCountDraft(travelRecord.count || 1);
    } else {
      onSaveTravel(id, {
        visited: true,
        count: 1,
        memo: '',
        lastDate: new Date().toISOString().slice(0, 10),
      });
      setMemoDraft('');
      setCountDraft(1);
      setShowTravelEditor(true);
    }
  };

  const handleSaveTravelForm = () => {
    onSaveTravel(id, {
      visited: true,
      count: Math.max(1, countDraft),
      memo: memoDraft.trim(),
      lastDate: new Date().toISOString().slice(0, 10),
    });
    setShowTravelEditor(false);
  };

  return (
    <div className={`panel-card ${isKids ? 'kids-mode' : ''}`}>
      <div className="panel-body">
        <div className="info-header">
          <div>
            <h2 className="info-title">{title}</h2>
            <div className="info-meta">
              <span className="meta-pill blue">{macroRegion}</span>
              <span className="meta-pill">{subtitle}</span>
              {isStamped && (
                <span className="meta-pill green">
                  <CheckCircle2 size={13} /> 학습 완료
                </span>
              )}
              {travelRecord?.visited && (
                <span className="meta-pill warm">❤️ 가본 곳 ({travelRecord.count}회)</span>
              )}
            </div>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleSpeakAll}
            title="설명을 음성으로 듣기"
          >
            <Volume2 size={17} /> 읽어주기
          </button>
        </div>

        {/* Description */}
        <div className="desc-box">{descText}</div>

        {/* Drill-down action for provinces */}
        {isProvince && canDrillDown && onDrillDown && (
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%', marginBottom: 14 }}
            onClick={onDrillDown}
          >
            <ZoomIn size={18} /> {title} 안쪽 시·군 확대해서 배우기
          </button>
        )}

        {/* Specialties */}
        <div className="section-label">
          <span>🎁 대표 특산물 &amp; 먹거리</span>
        </div>
        <div className="specialty-grid">
          {knowledge.specialties.map((item) => (
            <div
              key={item.name}
              className="specialty-card"
              onClick={() => {
                onCollectStickers(id, [item.name]);
                if (ttsEnabled) speakKorean(`${title}의 특산물, ${item.name}! ${item.note}`, true);
              }}
              style={{ cursor: 'pointer' }}
              title="클릭해서 특산물 스티커 수집 및 설명 듣기"
            >
              <div className="specialty-top">
                <span className="specialty-emoji">{item.icon}</span>
                <span>{item.name}</span>
              </div>
              <div className="specialty-note">{item.note}</div>
            </div>
          ))}
        </div>

        {/* Landmarks */}
        <div className="section-label">
          <MapPin size={15} />
          <span>대표 명소 &amp; 가볼 만한 곳</span>
        </div>
        <div className="landmark-list">
          {knowledge.landmarks.map((lm) => (
            <div key={lm.name} className="landmark-item">
              <div className="landmark-name">{lm.name}</div>
              <div className="landmark-summary">{lm.summary}</div>
            </div>
          ))}
        </div>

        {/* Fun Fact */}
        <div className="funfact-box">
          <strong>
            <Sparkles size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            알고 있나요?
          </strong>{' '}
          {knowledge.funFact}
        </div>

        {/* Dialect Greeting */}
        {knowledge.greeting && (
          <div className="greeting-box">
            <div>
              <div className="greeting-phrase">
                <MessageCircle size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                &ldquo;{knowledge.greeting.phrase}&rdquo;
              </div>
              <div className="greeting-meaning">{knowledge.greeting.meaning}</div>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => speakKorean(knowledge.greeting!.phrase, true, 0.92)}
            >
              <Volume2 size={14} /> 듣기
            </button>
          </div>
        )}

        {/* Action Row: Travel Log + Mini Quiz */}
        <div className="action-row">
          <button type="button" className="btn-secondary" onClick={handleToggleVisited}>
            <Heart
              size={16}
              fill={travelRecord?.visited ? '#ef4444' : 'none'}
              color={travelRecord?.visited ? '#ef4444' : 'currentColor'}
            />
            {travelRecord?.visited ? '여행 메모 수정' : '우리 가족 가본 곳 체크'}
          </button>
          <button
            type="button"
            className="btn-warm"
            onClick={() => onStartMiniQuiz(id, title)}
          >
            <HelpCircle size={16} /> 이 지역 바로 퀴즈
          </button>
        </div>

        {/* Travel Record Editor */}
        {showTravelEditor && (
          <div className="travel-box">
            <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
              ✈️ {title} 여행 기록 남기기
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>방문 횟수:</label>
              <input
                type="number"
                min={1}
                max={99}
                value={countDraft}
                onChange={(e) => setCountDraft(Number(e.target.value) || 1)}
                className="text-input"
                style={{ width: 76, padding: '6px 10px' }}
              />
            </div>
            <input
              type="text"
              className="text-input"
              placeholder="예: 2026 여름 가족 바다 여행! 맛있는 회를 먹었어요"
              value={memoDraft}
              onChange={(e) => setMemoDraft(e.target.value)}
            />
            <div className="action-row" style={{ marginTop: 10 }}>
              <button type="button" className="btn-primary" onClick={handleSaveTravelForm}>
                저장하기
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  onSaveTravel(id, { visited: false, count: 0, memo: '' });
                  setShowTravelEditor(false);
                }}
              >
                방문 취소
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
