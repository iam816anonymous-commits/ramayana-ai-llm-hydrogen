import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { CorpusManifest, KandaId, UnifiedShloka } from '../shared/types';
import { ShlokaCard, type ScriptVisibility } from './ShlokaCard';

interface CorpusReaderProps {
  manifest: CorpusManifest;
  initialTarget?: { kandaId: KandaId; sarga: number; shloka?: number } | null;
  visibility: ScriptVisibility;
  onToggleVisibility: (key: keyof ScriptVisibility) => void;
  onAnalyzeVerse: (shloka: UnifiedShloka) => void;
}

interface SargaSummaryItem {
  sarga: number;
  shlokaCount: number;
  heading?: string;
}

export const CorpusReader: React.FC<CorpusReaderProps> = ({
  manifest,
  initialTarget,
  visibility,
  onToggleVisibility,
  onAnalyzeVerse,
}) => {
  const [selectedKanda, setSelectedKanda] = useState<KandaId>(initialTarget?.kandaId || 'bala');
  const [selectedSarga, setSelectedSarga] = useState<number>(initialTarget?.sarga || 1);
  const [highlightShloka, setHighlightShloka] = useState<number | undefined>(initialTarget?.shloka);

  const [sargas, setSargas] = useState<SargaSummaryItem[]>([]);
  const [sargaFilter, setSargaFilter] = useState('');
  const [verses, setVerses] = useState<UnifiedShloka[]>([]);
  const [loadingSarga, setLoadingSarga] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jumpVerseInput, setJumpVerseInput] = useState('');

  useEffect(() => {
    if (initialTarget) {
      setSelectedKanda(initialTarget.kandaId);
      setSelectedSarga(initialTarget.sarga);
      setHighlightShloka(initialTarget.shloka);
    }
  }, [initialTarget]);

  // Load sarga list for selected Kanda
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/kanda/${selectedKanda}/sargas`)
      .then((r) => {
        if (!r.ok) throw new Error('Failed to load sarga catalog');
        return r.json();
      })
      .then((data) => {
        if (!cancelled) {
          setSargas(data.sargas || []);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedKanda]);

  // Load verses for selected Sarga
  useEffect(() => {
    let cancelled = false;
    setLoadingSarga(true);
    setError(null);
    fetch(`/api/sarga/${selectedKanda}/${selectedSarga}`)
      .then((r) => {
        if (!r.ok) throw new Error(`Sarga ${selectedSarga} not found`);
        return r.json();
      })
      .then((data) => {
        if (!cancelled) {
          setVerses(data.verses || []);
          setLoadingSarga(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
          setLoadingSarga(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedKanda, selectedSarga]);

  // Scroll to highlighted verse once loaded
  useEffect(() => {
    if (!loadingSarga && highlightShloka && verses.length > 0) {
      const kandaMeta = manifest.kandas.find((k) => k.id === selectedKanda);
      if (kandaMeta) {
        const el = document.getElementById(`verse-${kandaMeta.number}.${selectedSarga}.${highlightShloka}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    }
  }, [loadingSarga, highlightShloka, verses, selectedKanda, selectedSarga, manifest]);

  const activeKandaMeta = useMemo(
    () => manifest.kandas.find((k) => k.id === selectedKanda) || manifest.kandas[0],
    [manifest, selectedKanda]
  );

  const filteredSargas = useMemo(() => {
    const q = sargaFilter.trim().toLowerCase();
    if (!q) return sargas;
    return sargas.filter(
      (s) =>
        String(s.sarga).includes(q) ||
        (s.heading && s.heading.toLowerCase().includes(q))
    );
  }, [sargas, sargaFilter]);

  const handleSelectKanda = (id: KandaId) => {
    setSelectedKanda(id);
    setSelectedSarga(1);
    setHighlightShloka(undefined);
    setSargaFilter('');
  };

  const handleJumpVerse = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpVerseInput.trim());
    if (!num || Number.isNaN(num)) return;
    setHighlightShloka(num);
    const el = document.getElementById(`verse-${activeKandaMeta.number}.${selectedSarga}.${num}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const maxSarga = sargas.length > 0 ? sargas[sargas.length - 1].sarga : activeKandaMeta.sargaCount;
  const currentSargaHeading = verses[0]?.sargaHeading;

  const visibilityToggles: Array<{ key: keyof ScriptVisibility; label: string }> = [
    { key: 'devanagari', label: 'Devanagari' },
    { key: 'iast', label: 'IAST' },
    { key: 'teluguScript', label: 'తెలుగు లిపి' },
    { key: 'english', label: 'English' },
    { key: 'teluguTranslation', label: 'తెలుగు తాత్పర్యం' },
    { key: 'wordByWord', label: 'Pratipadārtha' },
    { key: 'hindiTranslation', label: 'हिन्दी' },
  ];

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-10 py-8">
      {/* Kanda Navigation Strip */}
      <div className="border-b border-[#D6CEBE] pb-5">
        <div className="text-xs tracking-widest uppercase text-[#78716C] mb-3">
          Seven Kāṇḍas · Caturviṁśati-sāhasrī Saṁhitā
        </div>
        <div className="flex flex-wrap gap-2">
          {manifest.kandas.map((k) => {
            const active = k.id === selectedKanda;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => handleSelectKanda(k.id)}
                className={`px-3.5 py-2 text-sm border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                    : 'bg-[#F3EFE7] text-[#292524] border-[#D6CEBE] hover:border-[#9A3412]'
                }`}
              >
                <span className="font-mono text-xs opacity-75 mr-1.5 tabular-nums">0{k.number}.</span>
                <span>{k.nameIAST}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Reader Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 items-start">
        {/* Left Sarga Directory Rail (3 cols) */}
        <aside className="lg:col-span-3 border border-[#D6CEBE] bg-[#F3EFE7]/70 p-4 lg:sticky lg:top-6">
          <div className="pb-3 border-b border-[#D6CEBE]">
            <h2 className="text-xl font-display font-semibold text-[#1C1917]">
              {activeKandaMeta.nameIAST}
            </h2>
            <p className="text-xs text-[#57534E] mt-1 tabular-nums">
              {activeKandaMeta.nameDevanagari} · {activeKandaMeta.nameTelugu} · {activeKandaMeta.sargaCount} Sargas · {activeKandaMeta.shlokaCount.toLocaleString()} Ślokas
            </p>
          </div>

          <div className="relative mt-3">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={sargaFilter}
              onChange={(e) => setSargaFilter(e.target.value)}
              placeholder="Filter sarga # or topic..."
              aria-label="Filter sargas"
              className="w-full pl-8 pr-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#9A3412]"
            />
          </div>

          <div className="mt-3 max-h-[540px] overflow-y-auto divide-y divide-[#E5DEC9]">
            {filteredSargas.map((s) => {
              const isSelected = s.sarga === selectedSarga;
              return (
                <button
                  key={s.sarga}
                  type="button"
                  onClick={() => {
                    setSelectedSarga(s.sarga);
                    setHighlightShloka(undefined);
                  }}
                  className={`w-full text-left py-2.5 px-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1C1917] text-[#FBF9F5]'
                      : 'hover:bg-[#EAE3D5] text-[#1C1917]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-medium tabular-nums">Sarga {s.sarga}</span>
                    <span className={`tabular-nums ${isSelected ? 'text-[#D6CEBE]' : 'text-[#78716C]'}`}>
                      {s.shlokaCount} v.
                    </span>
                  </div>
                  {s.heading && (
                    <p
                      className={`text-xs mt-1 line-clamp-2 ${
                        isSelected ? 'text-[#EAE3D5]' : 'text-[#57534E]'
                      }`}
                    >
                      {s.heading}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Folio Reading Column (9 cols) */}
        <div className="lg:col-span-9 space-y-6">
          {/* Sarga Header & Apparatus Bar */}
          <div className="border-b border-[#D6CEBE] pb-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs tracking-widest uppercase text-[#9A3412]">
                  {activeKandaMeta.nameIAST} · Sarga {selectedSarga}
                </div>
                <h1 className="text-3xl font-display font-semibold text-[#1C1917] mt-1 text-balance">
                  {currentSargaHeading || `${activeKandaMeta.nameIAST}, Canto ${selectedSarga}`}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={selectedSarga <= 1}
                  onClick={() => {
                    setSelectedSarga((s) => Math.max(1, s - 1));
                    setHighlightShloka(undefined);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#D6CEBE] bg-[#F3EFE7] text-[#1C1917] disabled:opacity-40 hover:border-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev Sarga</span>
                </button>
                <button
                  type="button"
                  disabled={selectedSarga >= maxSarga}
                  onClick={() => {
                    setSelectedSarga((s) => Math.min(maxSarga, s + 1));
                    setHighlightShloka(undefined);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#D6CEBE] bg-[#F3EFE7] text-[#1C1917] disabled:opacity-40 hover:border-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Next Sarga</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Script Layer Controls + Jump to Verse */}
            <div className="flex flex-wrap items-center justify-between gap-4 mt-5 pt-4 border-t border-[#EAE3D5]">
              <div className="flex flex-wrap items-center gap-1.5">
                {visibilityToggles.map((item) => {
                  const active = visibility[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onToggleVisibility(item.key)}
                      className={`px-2.5 py-1.5 text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                          : 'bg-[#FBF9F5] text-[#57534E] border-[#D6CEBE] hover:text-[#1C1917]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleJumpVerse} className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={verses.length || 200}
                  value={jumpVerseInput}
                  onChange={(e) => setJumpVerseInput(e.target.value)}
                  placeholder="Śloka #"
                  className="w-24 px-2.5 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] tabular-nums focus:outline-none focus:border-[#9A3412]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs bg-[#1C1917] text-[#FBF9F5] hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Jump
                </button>
              </form>
            </div>
          </div>

          {/* Verses List */}
          {loadingSarga ? (
            <div className="py-16 text-center text-sm text-[#57534E]">
              Loading critical recensions for {activeKandaMeta.nameIAST} Sarga {selectedSarga}...
            </div>
          ) : error ? (
            <div className="p-6 border border-[#9A3412]/40 bg-[#FAF5EE] text-sm text-[#7C2D12]">
              {error}
            </div>
          ) : (
            <div className="space-y-5">
              {verses.map((v) => (
                <ShlokaCard
                  key={v.id}
                  shloka={v}
                  visibility={visibility}
                  highlighted={highlightShloka === v.shloka}
                  onAnalyzeVerse={onAnalyzeVerse}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
