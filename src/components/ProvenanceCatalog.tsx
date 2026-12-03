import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { CorpusManifest, KandaId } from '../shared/types';

interface ProvenanceCatalogProps {
  manifest: CorpusManifest;
  onOpenKanda: (kandaId: KandaId) => void;
}

export const ProvenanceCatalog: React.FC<ProvenanceCatalogProps> = ({ manifest, onOpenKanda }) => {
  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-12">
      {/* Header & Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-[#D6CEBE] pb-10">
        <div className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <div className="text-xs tracking-widest uppercase text-[#9A3412]">
              Archival Provenance & From-Scratch Model Architecture
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-semibold text-[#1C1917] mt-2 text-balance">
              Three Trusted Repositories Unified Without External AI Dependencies
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#44403C] max-w-2xl">
              Ādikāvya operates exclusively on a locally unified corpus of {manifest.totalShlokas.toLocaleString()} shlokas across {manifest.totalSargas} sargas. Retrieval, cross-script phonetic matching, domain-boundary enforcement, and citation-grounded discourse synthesis execute deterministically inside our own TypeScript engine.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 mt-8 pt-6 border-t border-[#E5DEC9]">
            <div>
              <div className="text-xs uppercase tracking-wider text-[#78716C]">Indexed Ślokas</div>
              <div className="text-2xl sm:text-3xl font-display font-semibold text-[#1C1917] mt-1 tabular-nums">
                {manifest.totalShlokas.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-[#78716C]">Total Sargas</div>
              <div className="text-2xl sm:text-3xl font-display font-semibold text-[#1C1917] mt-1 tabular-nums">
                {manifest.totalSargas}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-[#78716C]">Trusted Datasets</div>
              <div className="text-2xl sm:text-3xl font-display font-semibold text-[#1C1917] mt-1 tabular-nums">
                {manifest.sources.length}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <figure className="h-full flex flex-col">
            <div className="relative flex-1 min-h-[240px] border border-[#D6CEBE] bg-[#EAE3D5] overflow-hidden">
              <img
                src="/src/assets/images/archival_manuscript_codex_1796281020449.jpg"
                alt="Ancient Sanskrit palm-leaf manuscript codex of the Valmiki Ramayana resting on warm limestone"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="text-xs font-serif italic text-[#57534E] mt-2">
              Fig. 1 — Archival palm-leaf codex representing the Caturviṁśati-sāhasrī Saṁhitā textual tradition.
            </figcaption>
          </figure>
        </div>
      </div>

      {/* Three Trusted Sources */}
      <div>
        <h2 className="text-2xl font-display font-semibold text-[#1C1917] pb-3 border-b border-[#D6CEBE]">
          01. Verified Primary Data Sources
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
          {manifest.sources.map((src, idx) => (
            <div key={src.id} className="border border-[#D6CEBE] bg-[#FBF9F5] p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs font-mono text-[#9A3412] tabular-nums">
                  Source 0{idx + 1} · {src.verseCount.toLocaleString()} verse records
                </div>
                <h3 className="text-xl font-display font-semibold text-[#1C1917] mt-2">
                  {src.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#44403C]">
                  {src.description}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#EAE3D5] space-y-2">
                <div className="text-xs text-[#57534E]">
                  {src.languages.join(' · ')}
                </div>
                <a
                  href={src.repository}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] hover:underline"
                >
                  <span>Inspect Repository</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Seven Kandas Table */}
      <div>
        <h2 className="text-2xl font-display font-semibold text-[#1C1917] pb-3 border-b border-[#D6CEBE]">
          02. Structural Distribution Across the Seven Kāṇḍas
        </h2>
        <div className="mt-4 overflow-x-auto border border-[#D6CEBE]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3EFE7] border-b border-[#D6CEBE] text-xs uppercase tracking-wider text-[#57534E]">
                <th className="py-3 px-4 font-medium">Kāṇḍa</th>
                <th className="py-3 px-4 font-medium">Devanagari & Telugu</th>
                <th className="py-3 px-4 font-medium text-right">Sargas</th>
                <th className="py-3 px-4 font-medium text-right">Ślokas</th>
                <th className="py-3 px-4 font-medium">Thematic Scope</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DEC9] text-sm">
              {manifest.kandas.map((k) => (
                <tr key={k.id} className="hover:bg-[#F3EFE7]/50 transition-colors">
                  <td className="py-3.5 px-4 font-medium text-[#1C1917] whitespace-nowrap">
                    {k.number}. {k.nameIAST}
                  </td>
                  <td className="py-3.5 px-4 text-[#44403C] whitespace-nowrap">
                    {k.nameDevanagari} · {k.nameTelugu}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#292524]">
                    {k.sargaCount}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#292524]">
                    {k.shlokaCount.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-[#57534E] max-w-md">
                    {k.summary}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenKanda(k.id)}
                      className="text-xs font-medium text-[#9A3412] hover:underline cursor-pointer"
                    >
                      Read Sarga 1
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model Architecture Specification */}
      <div className="border-t border-[#D6CEBE] pt-8">
        <h2 className="text-2xl font-display font-semibold text-[#1C1917] pb-3 border-b border-[#D6CEBE]">
          03. From-Scratch Engine Pipeline
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-6">
          <div className="border border-[#D6CEBE] bg-[#F3EFE7]/60 p-5">
            <div className="text-xs font-mono text-[#9A3412]">01. Linguistic Front-End</div>
            <h3 className="text-lg font-display font-semibold text-[#1C1917] mt-1.5">
              Brahmic & Phonetic Canonicalizer
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
              Rule-based Devanagari ↔ IAST ↔ Telugu ↔ Harvard-Kyoto engine with Sandhi compound splitting and aspirate/sibilant normalization.
            </p>
          </div>
          <div className="border border-[#D6CEBE] bg-[#F3EFE7]/60 p-5">
            <div className="text-xs font-mono text-[#9A3412]">02. Multi-Field Index</div>
            <h3 className="text-lg font-display font-semibold text-[#1C1917] mt-1.5">
              5-Field Okapi BM25F
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
              Inverted posting lists weighting Sanskrit canonical stems, Telugu translations, English prose, pratipadārtha glosses, and Hindi text.
            </p>
          </div>
          <div className="border border-[#D6CEBE] bg-[#F3EFE7]/60 p-5">
            <div className="text-xs font-mono text-[#9A3412]">03. Morphological Reranker</div>
            <h3 className="text-lg font-display font-semibold text-[#1C1917] mt-1.5">
              Trigram Cosine & Citation Parser
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
              Character 3-gram cosine similarity handles Sanskrit/Telugu inflections alongside direct Kāṇḍa.Sarga.Śloka citation resolution.
            </p>
          </div>
          <div className="border border-[#D6CEBE] bg-[#F3EFE7]/60 p-5">
            <div className="text-xs font-mono text-[#9A3412]">04. Strict Grounding</div>
            <h3 className="text-lg font-display font-semibold text-[#1C1917] mt-1.5">
              Corpus-Boundary Gatekeeper
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
              Rejects out-of-domain queries lacking textual witness rather than fabricating claims; synthesizes prose strictly from retrieved verses.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
