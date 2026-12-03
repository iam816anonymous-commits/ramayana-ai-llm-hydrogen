import React, { useEffect, useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';

interface ModelInfoPayload {
  service: string;
  externalAiDependencies: string;
  corpus: {
    totalShlokas: number;
    totalSargas: number;
  };
  neuralModel: {
    architecture: string;
    embeddingDim: number;
    vocabSize: number;
    verseVectors: number;
    mlpHiddenUnits: number;
    trainingEpochs: number;
    trainingLoss: number;
    trainedAt: string;
  } | null;
}

type CodeLang = 'curl' | 'javascript' | 'python';

export const ApiIntegrationView: React.FC = () => {
  const [modelInfo, setModelInfo] = useState<ModelInfoPayload | null>(null);
  const [codeLang, setCodeLang] = useState<CodeLang>('curl');
  const [copied, setCopied] = useState(false);

  const [testEndpoint, setTestEndpoint] = useState<'ask' | 'semantic-search'>('ask');
  const [testQuery, setTestQuery] = useState('compassion and refuge for Vibhishana');
  const [testResult, setTestResult] = useState<string>('');
  const [testing, setTesting] = useState(false);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://your-app-url';

  useEffect(() => {
    fetch('/api/v1/model-info')
      .then((r) => r.json())
      .then((data: ModelInfoPayload) => setModelInfo(data))
      .catch(() => {});
  }, []);

  const snippets: Record<CodeLang, string> = {
    curl: `curl -X POST "${baseUrl}/api/v1/ask" \\
  -H "Content-Type: application/json" \\
  -d '{"query": "What qualities did Valmiki ask Narada about?", "language": "en"}'`,
    javascript: `const response = await fetch("${baseUrl}/api/v1/ask", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    query: "What qualities did Valmiki ask Narada about?",
    language: "en"
  })
});
const data = await response.json();
console.log(data.thesis, data.citations);`,
    python: `import requests

res = requests.post(
    "${baseUrl}/api/v1/ask",
    json={
        "query": "What qualities did Valmiki ask Narada about?",
        "language": "en",
    },
)
print(res.json()["thesis"])`,
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(snippets[codeLang]).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleRunTest = async () => {
    if (!testQuery.trim()) return;
    setTesting(true);
    setTestResult('');
    try {
      const path = testEndpoint === 'ask' ? '/api/v1/ask' : '/api/v1/semantic-search';
      const body =
        testEndpoint === 'ask'
          ? { query: testQuery, language: 'en' }
          : { query: testQuery, topK: 4 };
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      setTestResult(JSON.stringify(json, null, 2));
    } catch (err: any) {
      setTestResult(JSON.stringify({ error: err?.message || 'Request failed' }, null, 2));
    } finally {
      setTesting(false);
    }
  };

  const endpoints = [
    {
      method: 'POST',
      path: '/api/v1/ask',
      desc: 'Full neural + BM25F inquiry returning thesis, exposition, neural inference trace, and verified Kāṇḍa.Sarga.Śloka citations.',
    },
    {
      method: 'POST',
      path: '/api/v1/semantic-search',
      desc: 'Dense 64-d Skip-Gram cosine vector search directly across all 24,483 unified śloka embeddings.',
    },
    {
      method: 'GET',
      path: '/api/v1/verse/:id',
      desc: 'Retrieve any specific verse (e.g. 1.1.1) in Devanagari, IAST, Telugu script, Telugu translation, English, and Hindi.',
    },
    {
      method: 'GET',
      path: '/api/v1/sarga/:kandaId/:sarga',
      desc: 'Fetch an entire Sarga with all verses and sarga-level critical headings.',
    },
    {
      method: 'POST',
      path: '/api/v1/transliterate',
      desc: 'Convert text deterministically across Devanagari, IAST, Harvard-Kyoto, Telugu script, and phonetic canonical stems.',
    },
    {
      method: 'GET',
      path: '/api/v1/model-info',
      desc: 'Inspect trained neural architecture dimensions, vocabulary size, training loss, and corpus coverage.',
    },
  ];

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-10">
      <div className="max-w-3xl">
        <div className="text-xs tracking-widest uppercase text-[#9A3412]">
          CORS-Enabled Public Endpoints · From-Scratch Neural Architecture
        </div>
        <h1 className="text-3xl sm:text-4xl font-display font-semibold text-[#1C1917] mt-2 text-balance">
          Use Ādikāvya Neural APIs Anywhere
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#44403C]">
          All endpoints expose standard JSON over HTTP with CORS enabled (<code className="font-mono text-sm">Access-Control-Allow-Origin: *</code>). External websites, mobile apps, Python notebooks, or backend services can query the trained Vālmīki Rāmāyaṇa neural model directly once deployed, with zero external AI keys required.
        </p>
      </div>

      {/* Trained Neural Model Telemetry Grid */}
      {modelInfo?.neuralModel && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6 py-6 border-y border-[#D6CEBE]">
          <div>
            <div className="text-xs uppercase tracking-wider text-[#78716C]">Embedding Space</div>
            <div className="text-2xl font-display font-semibold text-[#1C1917] mt-1 tabular-nums">
              {modelInfo.neuralModel.embeddingDim}-D SGNS
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-[#78716C]">Neural Vocabulary</div>
            <div className="text-2xl font-display font-semibold text-[#1C1917] mt-1 tabular-nums">
              {modelInfo.neuralModel.vocabSize.toLocaleString()} terms
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-[#78716C]">Verse Vectors</div>
            <div className="text-2xl font-display font-semibold text-[#1C1917] mt-1 tabular-nums">
              {modelInfo.neuralModel.verseVectors.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-[#78716C]">MLP Hidden Units</div>
            <div className="text-2xl font-display font-semibold text-[#1C1917] mt-1 tabular-nums">
              {modelInfo.neuralModel.mlpHiddenUnits} ReLU
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-[#78716C]">SGNS Final Loss</div>
            <div className="text-2xl font-display font-semibold text-[#1C1917] mt-1 tabular-nums">
              {modelInfo.neuralModel.trainingLoss}
            </div>
          </div>
        </div>
      )}

      {/* Endpoints Reference + Live Tester */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div>
            <h2 className="text-2xl font-display font-semibold text-[#1C1917] pb-3 border-b border-[#D6CEBE]">
              01. Available REST Endpoints
            </h2>
            <div className="divide-y divide-[#E5DEC9] border-b border-[#D6CEBE]">
              {endpoints.map((ep) => (
                <div key={ep.path} className="py-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs font-medium text-[#9A3412] w-11 shrink-0">
                      {ep.method}
                    </span>
                    <code className="font-mono text-sm text-[#1C1917]">{ep.path}</code>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#57534E] pl-14">
                    {ep.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Code Integration Snippets */}
          <div className="border border-[#D6CEBE] bg-[#F3EFE7]/70 p-5">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#D6CEBE]">
              <div className="flex items-center gap-1.5">
                {(['curl', 'javascript', 'python'] as CodeLang[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setCodeLang(lang)}
                    className={`px-3 py-1 text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      codeLang === lang
                        ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                        : 'bg-[#FBF9F5] text-[#57534E] border-[#D6CEBE]'
                    }`}
                  >
                    {lang === 'curl' ? 'cURL' : lang === 'javascript' ? 'JavaScript' : 'Python'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#14532D]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="mt-4 overflow-x-auto text-xs font-mono leading-relaxed text-[#1C1917] bg-[#FBF9F5] p-4 border border-[#E5DEC9]">
              {snippets[codeLang]}
            </pre>
          </div>
        </div>

        {/* Interactive Endpoint Tester */}
        <div className="lg:col-span-6 border border-[#D6CEBE] bg-[#FBF9F5] p-6 space-y-5">
          <div className="border-b border-[#D6CEBE] pb-3 flex items-center justify-between gap-4">
            <h2 className="text-2xl font-display font-semibold text-[#1C1917]">
              02. Live API Console
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTestEndpoint('ask')}
                className={`px-2.5 py-1 text-xs border transition-colors cursor-pointer ${
                  testEndpoint === 'ask'
                    ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                    : 'bg-[#F3EFE7] text-[#57534E] border-[#D6CEBE]'
                }`}
              >
                /api/v1/ask
              </button>
              <button
                type="button"
                onClick={() => setTestEndpoint('semantic-search')}
                className={`px-2.5 py-1 text-xs border transition-colors cursor-pointer ${
                  testEndpoint === 'semantic-search'
                    ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                    : 'bg-[#F3EFE7] text-[#57534E] border-[#D6CEBE]'
                }`}
              >
                /api/v1/semantic-search
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              placeholder="Enter query to test JSON response..."
              className="flex-1 px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] focus:outline-none focus:border-[#9A3412]"
            />
            <button
              type="button"
              disabled={testing || !testQuery.trim()}
              onClick={handleRunTest}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{testing ? 'Calling...' : 'Send Request'}</span>
            </button>
          </div>

          <pre className="h-[420px] overflow-auto p-4 bg-[#F3EFE7]/70 border border-[#D6CEBE] text-xs font-mono leading-relaxed text-[#292524]">
            {testResult || '// Click "Send Request" to inspect the live JSON payload returned by your server.'}
          </pre>
        </div>
      </div>
    </section>
  );
};
