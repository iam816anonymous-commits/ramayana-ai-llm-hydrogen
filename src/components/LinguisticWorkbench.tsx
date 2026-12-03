import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { transliterateAllScripts } from '../shared/linguistics';

interface LinguisticWorkbenchProps {
  onQueryCorpus: (queryText: string) => void;
}

const SAMPLE_PHRASES = [
  {
    label: 'Bāla Kāṇḍa 1.1 (Devanagari)',
    text: 'तपस्स्वाध्यायनिरतं तपस्वी वाग्विदां वरम् । नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुङ्गवम् ॥',
  },
  {
    label: 'IAST Diacritics',
    text: 'rāmo vigrahavān dharmaḥ sādhuḥ satyaparākramaḥ',
  },
  {
    label: 'Telugu Script (తెలుగు)',
    text: 'తపశ్శీలుడు వాల్మీకిమహర్షి నారదుని ప్రశ్నించెను',
  },
  {
    label: 'Harvard-Kyoto ASCII',
    text: 'zaraNAgatiH vibhISaNaH rAmaH dharmAtmA',
  },
];

export const LinguisticWorkbench: React.FC<LinguisticWorkbenchProps> = ({ onQueryCorpus }) => {
  const [inputText, setInputText] = useState(SAMPLE_PHRASES[0].text);

  const result = useMemo(() => transliterateAllScripts(inputText), [inputText]);

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10">
      <div className="max-w-3xl">
        <div className="text-xs tracking-widest uppercase text-[#9A3412]">
          From-Scratch Rule-Based Brahmic & Phonetic Architecture
        </div>
        <h1 className="text-3xl sm:text-4xl font-display font-semibold text-[#1C1917] mt-2 text-balance">
          Sanskrit, IAST, Harvard-Kyoto & Telugu Transliteration Workbench
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#44403C]">
          Every syllable, virāma conjunct, anusvāra, visarga, and Brahmic vowel matra is transformed deterministically in local code without external models. The same phonetic canonicalizer powers cross-script retrieval across all 24,483 shlokas.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Input Column */}
        <div className="lg:col-span-5 border border-[#D6CEBE] bg-[#F3EFE7]/70 p-6">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#D6CEBE]">
            <span className="text-xs tracking-wider uppercase text-[#57534E]">
              Input Text
            </span>
            <span className="font-mono text-xs text-[#9A3412]">
              Detected: {result.detectedScript.toUpperCase()}
            </span>
          </div>

          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={5}
            aria-label="Source text for transliteration"
            placeholder="Enter Devanagari, IAST (ā ī ū ṛ ś ṣ), Harvard-Kyoto, or Telugu..."
            className="w-full mt-4 p-4 bg-[#FBF9F5] border border-[#D6CEBE] text-base leading-relaxed text-[#1C1917] focus:outline-none focus:border-[#9A3412]"
          />

          <div className="mt-4">
            <div className="text-xs text-[#78716C] mb-2">Sample Inputs</div>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_PHRASES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setInputText(sample.text)}
                  className="px-3 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] text-[#292524] hover:border-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#D6CEBE]">
            <button
              type="button"
              disabled={!inputText.trim()}
              onClick={() => onQueryCorpus(inputText)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Query Ramayana Corpus with This Phrase</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Output Transformations Column */}
        <div className="lg:col-span-7 space-y-4">
          <div className="border border-[#D6CEBE] bg-[#FBF9F5] p-6">
            <div className="text-xs tracking-wider uppercase text-[#78716C]">
              Devanagari Script (देवनागरी)
            </div>
            <p className="mt-2 text-xl leading-relaxed text-[#1C1917]">
              {result.devanagari || '—'}
            </p>
          </div>

          <div className="border border-[#D6CEBE] bg-[#FBF9F5] p-6">
            <div className="text-xs tracking-wider uppercase text-[#78716C]">
              Standardized IAST Transliteration
            </div>
            <p className="mt-2 text-lg italic leading-relaxed text-[#1C1917]">
              {result.iast || '—'}
            </p>
          </div>

          <div className="border border-[#D6CEBE] bg-[#FBF9F5] p-6">
            <div className="text-xs tracking-wider uppercase text-[#78716C]">
              Telugu Brahmic Script Alignment (తెలుగు లిపి)
            </div>
            <p className="mt-2 text-xl leading-relaxed text-[#1C1917]">
              {result.telugu || '—'}
            </p>
          </div>

          <div className="border border-[#D6CEBE] bg-[#F3EFE7]/60 p-6">
            <div className="text-xs tracking-wider uppercase text-[#78716C]">
              Sandhi & Phonetic Canonical Form (Search Index Key)
            </div>
            <p className="mt-2 font-mono text-sm leading-relaxed text-[#9A3412] break-words">
              {result.phoneticCanonical || '—'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
