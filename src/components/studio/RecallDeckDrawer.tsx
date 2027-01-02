import React, { useState } from 'react';
import type { SavedVisualNote } from '../../storage/store';
import type { LanguageCode } from '../../types/settings';
import { t } from '../../i18n/messages';
import {
  exportCardsToAnkiTsv,
  exportNotesToObsidianMd,
  getDueRecallCards,
  scheduleFsrsCard,
  type FsrsRating,
  type RecallCard,
} from '../../learning/fsrs-engine';
import { KaTeXMath } from '../common/KaTeXMath';

interface RecallDeckDrawerProps {
  notes: SavedVisualNote[];
  cards: RecallCard[];
  lang: LanguageCode;
  onRateCard: (updated: RecallCard) => void;
  onOpenNote: (note: SavedVisualNote) => void;
  onDeleteNote: (noteId: string) => void;
  onToast: (msg: string) => void;
}

export const RecallDeckDrawer: React.FC<RecallDeckDrawerProps> = ({
  notes,
  cards,
  lang,
  onRateCard,
  onOpenNote,
  onDeleteNote,
  onToast,
}) => {
  const [tab, setTab] = useState<'recall' | 'notes'>('recall');
  const [revealed, setRevealed] = useState(false);

  const dueCards = getDueRecallCards(cards);
  const currentCard = dueCards[0] ?? null;

  const downloadTextFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAnki = () => {
    if (cards.length === 0) return;
    const tsv = exportCardsToAnkiTsv(cards, lang);
    downloadTextFile('d2l-anki-cards.tsv', tsv, 'text/tab-separated-values;charset=utf-8');
    onToast(
      lang === 'vi'
        ? `Đã xuất ${cards.length} thẻ Anki (.tsv chuẩn MathJax)`
        : `Exported ${cards.length} Anki cards (.tsv MathJax)`,
    );
  };

  const handleExportObsidian = () => {
    if (notes.length === 0) return;
    const md = exportNotesToObsidianMd(notes, lang);
    downloadTextFile('d2l-study-notebook.md', md, 'text/markdown;charset=utf-8');
    onToast(
      lang === 'vi'
        ? `Đã xuất ${notes.length} ghi chú ra Markdown`
        : `Exported ${notes.length} notes to Markdown`,
    );
  };

  const handleRate = (rating: FsrsRating) => {
    if (!currentCard) return;
    const next = scheduleFsrsCard(currentCard, rating);
    setRevealed(false);
    onRateCard(next);
  };

  return (
    <div className="mk-card" style={{ borderColor: 'var(--mk-yellow)' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
          marginBottom: 8,
        }}
      >
        <div className="mk-subtabs" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`mk-subtab ${tab === 'recall' ? 'active' : ''}`}
            onClick={() => setTab('recall')}
          >
            {t(lang, 'recallTitle')} ({dueCards.length})
          </button>
          <button
            type="button"
            className={`mk-subtab ${tab === 'notes' ? 'active' : ''}`}
            onClick={() => setTab('notes')}
          >
            {t(lang, 'savedNotes')} ({notes.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          {cards.length > 0 && (
            <button
              type="button"
              className="mk-btn"
              style={{ padding: '2px 7px', fontSize: 10.5 }}
              onClick={handleExportAnki}
            >
              {t(lang, 'exportAnki')}
            </button>
          )}
          {notes.length > 0 && (
            <button
              type="button"
              className="mk-btn"
              style={{ padding: '2px 7px', fontSize: 10.5 }}
              onClick={handleExportObsidian}
            >
              {t(lang, 'exportObsidian')}
            </button>
          )}
        </div>
      </div>

      {tab === 'recall' ? (
        currentCard ? (
          <div
            style={{
              padding: '9px 10px',
              background: 'var(--mk-bg-input)',
              border: '1px solid var(--mk-border)',
              borderRadius: 4,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="mk-badge">{currentCard.kind.toUpperCase()}</span>
              <span className="mk-mono" style={{ fontSize: 10.5, color: 'var(--mk-fg-muted)' }}>
                S={currentCard.stability}d | D={currentCard.difficulty}
              </span>
            </div>

            <div style={{ fontSize: 12.2, color: 'var(--mk-fg)', marginBottom: 6 }}>
              {lang === 'vi' ? currentCard.frontVi : currentCard.frontEn}
            </div>

            {currentCard.frontLatex && (
              <div className="mk-formula-chip" style={{ marginBottom: 8 }}>
                <KaTeXMath tex={currentCard.frontLatex} />
              </div>
            )}

            {!revealed ? (
              <button
                type="button"
                className="mk-btn mk-btn-primary"
                style={{ width: '100%', padding: '6px 10px' }}
                onClick={() => setRevealed(true)}
              >
                {t(lang, 'recallShowAnswer')}
              </button>
            ) : (
              <div>
                <div
                  style={{
                    marginTop: 6,
                    padding: '7px 9px',
                    background: 'var(--mk-bg-card)',
                    borderLeft: '3px solid var(--mk-green)',
                    borderRadius: 3,
                    fontSize: 12,
                    color: 'var(--mk-fg)',
                  }}
                >
                  {lang === 'vi' ? currentCard.backVi : currentCard.backEn}
                  {currentCard.backLatex && (
                    <div style={{ marginTop: 6 }}>
                      <KaTeXMath tex={currentCard.backLatex} />
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: 5,
                    marginTop: 8,
                  }}
                >
                  <button
                    type="button"
                    className="mk-btn"
                    style={{ color: 'var(--mk-pink)', borderColor: 'var(--mk-pink)' }}
                    onClick={() => handleRate(1)}
                  >
                    {t(lang, 'recallAgain')}
                  </button>
                  <button
                    type="button"
                    className="mk-btn"
                    style={{ color: 'var(--mk-orange)' }}
                    onClick={() => handleRate(2)}
                  >
                    {t(lang, 'recallHard')}
                  </button>
                  <button
                    type="button"
                    className="mk-btn"
                    style={{ color: 'var(--mk-green)', borderColor: 'var(--mk-green)' }}
                    onClick={() => handleRate(3)}
                  >
                    {t(lang, 'recallGood')}
                  </button>
                  <button
                    type="button"
                    className="mk-btn"
                    style={{ color: 'var(--mk-cyan)' }}
                    onClick={() => handleRate(4)}
                  >
                    {t(lang, 'recallEasy')}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ color: 'var(--mk-fg-muted)', fontSize: 12 }}>
            {t(lang, 'recallEmpty')}
          </div>
        )
      ) : notes.length === 0 ? (
        <div style={{ color: 'var(--mk-fg-muted)', fontSize: 12 }}>
          {lang === 'vi'
            ? 'Chưa có ghi chú minh hoạ nào được lưu.'
            : 'No saved visual notes yet.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {notes.map((n) => (
            <div
              key={n.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '7px 9px',
                background: 'var(--mk-bg-input)',
                borderRadius: 4,
                border: '1px solid var(--mk-border)',
              }}
            >
              <button
                type="button"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--mk-fg)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  flex: 1,
                  fontSize: 12,
                }}
                onClick={() => onOpenNote(n)}
              >
                <strong>{lang === 'vi' ? n.spec.titleVi : n.spec.titleEn}</strong>
                <div style={{ fontSize: 10.5, color: 'var(--mk-comment)' }}>
                  {n.pageTitle}
                </div>
              </button>
              <button
                type="button"
                className="mk-btn"
                style={{ padding: '2px 7px', color: 'var(--mk-pink)' }}
                onClick={() => onDeleteNote(n.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
