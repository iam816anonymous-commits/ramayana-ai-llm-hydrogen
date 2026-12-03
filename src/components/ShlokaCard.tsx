import React from 'react';
import { BookOpen, Copy, Check, Sparkles } from 'lucide-react';
import type { UnifiedShloka } from '../shared/types';

export interface ScriptVisibility {
  devanagari: boolean;
  iast: boolean;
  teluguScript: boolean;
  wordByWord: boolean;
  english: boolean;
  teluguTranslation: boolean;
  hindiTranslation: boolean;
}

interface ShlokaCardProps {
  shloka: UnifiedShloka;
  visibility: ScriptVisibility;
  highlighted?: boolean;
  compact?: boolean;
  onOpenInReader?: (shloka: UnifiedShloka) => void;
  onAnalyzeVerse?: (shloka: UnifiedShloka) => void;
}

const SOURCE_NAMES: Record<string, string> = {
  venkatreddy: 'Venkatreddy',
  iitk_shloka_dataset: 'IITK Shloka',
  gitapress: 'Gita Press',
};

export const ShlokaCard: React.FC<ShlokaCardProps> = ({
  shloka,
  visibility,
  highlighted = false,
  compact = false,
  onOpenInReader,
  onAnalyzeVerse,
}) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopyCitation = () => {
    const text = [
      `[${shloka.kandaName} ${shloka.sarga}.${shloka.shloka}]`,
      shloka.sanskritDevanagari,
      shloka.sanskritIAST,
      shloka.englishTranslation,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <article
      id={`verse-${shloka.id}`}
      className={`border transition-colors duration-150 ${
        highlighted
          ? 'border-[#9A3412] bg-[#FAF5EE]'
          : 'border-[#D6CEBE] bg-[#FBF9F5]'
      } ${compact ? 'p-5' : 'p-6 sm:p-7'}`}
    >
      {/* Clean unboxed metadata header */}
      <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[#E5DEC9]">
        <div className="flex flex-wrap items-baseline gap-2 text-xs tracking-wide text-[#57534E]">
          <span className="font-mono font-medium text-[#9A3412] tabular-nums">
            {shloka.kandaName} {shloka.sarga}.{shloka.shloka}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">ID {shloka.id}</span>
          <span aria-hidden="true">·</span>
          <span>{shloka.sources.map((s) => SOURCE_NAMES[s] || s).join(' / ')}</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleCopyCitation}
            className="inline-flex items-center gap-1.5 text-xs text-[#57534E] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Copy citation and verse text"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#14532D]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {onOpenInReader && (
            <button
              type="button"
              onClick={() => onOpenInReader(shloka)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open in Reader</span>
            </button>
          )}

          {onAnalyzeVerse && (
            <button
              type="button"
              onClick={() => onAnalyzeVerse(shloka)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A3412] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Analyze</span>
            </button>
          )}
        </div>
      </div>

      {/* Verse Body */}
      <div className="mt-4 space-y-4">
        {visibility.devanagari && shloka.sanskritDevanagari && (
          <p className="text-lg sm:text-xl leading-relaxed text-[#1C1917] font-medium">
            {shloka.sanskritDevanagari}
          </p>
        )}

        {visibility.iast && shloka.sanskritIAST && (
          <p className="text-sm sm:text-[15px] italic leading-relaxed text-[#44403C]">
            {shloka.sanskritIAST}
          </p>
        )}

        {visibility.teluguScript && shloka.sanskritTeluguScript && (
          <div className="pt-2 border-t border-[#EFE9DC]">
            <div className="text-[11px] tracking-wider uppercase text-[#78716C] mb-1">
              Sanskrit in Telugu Script (తెలుగు లిపి)
            </div>
            <p className="text-base sm:text-[17px] leading-relaxed text-[#292524]">
              {shloka.sanskritTeluguScript}
            </p>
          </div>
        )}

        {visibility.english && shloka.englishTranslation && (
          <div className="pt-2 border-t border-[#EFE9DC]">
            <div className="text-[11px] tracking-wider uppercase text-[#78716C] mb-1">
              English Scholarly Translation
            </div>
            <p className="text-[15px] sm:text-base leading-relaxed text-[#1C1917]">
              {shloka.englishTranslation}
            </p>
            {shloka.englishSecondary && (
              <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                <span className="font-medium text-[#44403C]">Parallel Recension: </span>
                {shloka.englishSecondary}
              </p>
            )}
          </div>
        )}

        {visibility.teluguTranslation && shloka.teluguTranslation && (
          <div className="pt-2 border-t border-[#EFE9DC]">
            <div className="text-[11px] tracking-wider uppercase text-[#78716C] mb-1">
              Telugu Meaning (తెలుగు తాత్పర్యము)
            </div>
            <p className="text-[15px] sm:text-base leading-relaxed text-[#1C1917]">
              {shloka.teluguTranslation}
            </p>
          </div>
        )}

        {visibility.wordByWord && shloka.wordByWord && (
          <div className="pt-2 border-t border-[#EFE9DC]">
            <div className="text-[11px] tracking-wider uppercase text-[#78716C] mb-1">
              Pratipadārtha (Word-by-Word Gloss)
            </div>
            <p className="text-sm leading-relaxed text-[#44403C]">{shloka.wordByWord}</p>
          </div>
        )}

        {visibility.hindiTranslation && shloka.hindiTranslation && (
          <div className="pt-2 border-t border-[#EFE9DC]">
            <div className="text-[11px] tracking-wider uppercase text-[#78716C] mb-1">
              Hindi Meaning (हिन्दी भावार्थ)
            </div>
            <p className="text-sm leading-relaxed text-[#44403C]">{shloka.hindiTranslation}</p>
          </div>
        )}
      </div>
    </article>
  );
};
