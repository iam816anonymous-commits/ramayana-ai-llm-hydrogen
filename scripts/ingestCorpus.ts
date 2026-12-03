import fs from 'fs';
import path from 'path';
import { devanagariToIAST, devanagariToTelugu } from '../src/shared/linguistics';
import type { CorpusManifest, KandaId, KandaMetadata, SourceRepoId, UnifiedShloka } from '../src/shared/types';

interface KandaSpec {
  id: KandaId;
  number: number;
  nameIAST: string;
  nameEnglish: string;
  nameDevanagari: string;
  nameTelugu: string;
  svenSanFile: string;
  svenTransDir: string;
  lakshayFile: string;
  gitapressFile: string;
  summary: string;
}

const KANDA_SPECS: KandaSpec[] = [
  {
    id: 'bala',
    number: 1,
    nameIAST: 'Bāla Kāṇḍa',
    nameEnglish: 'Bala Kanda',
    nameDevanagari: 'बालकाण्डम्',
    nameTelugu: 'బాలకాండము',
    svenSanFile: 'balakanda_all.json',
    svenTransDir: 'bala_kanda',
    lakshayFile: '01_Bala_Kanda.json',
    gitapressFile: 'Valmiki_Ramayan_Balakanda.json',
    summary: 'The Book of Youth: Nārada’s summary to Vālmīki, the birth of Śrī Rāma and his brothers in Ayodhyā, Viśvāmitra’s yajña protection, and Rāma’s marriage to Sītā in Mithilā.',
  },
  {
    id: 'ayodhya',
    number: 2,
    nameIAST: 'Ayodhyā Kāṇḍa',
    nameEnglish: 'Ayodhya Kanda',
    nameDevanagari: 'अयोध्याकाण्डम्',
    nameTelugu: 'అయోధ్యకాండము',
    svenSanFile: 'ayodhyakanda_all.json',
    svenTransDir: 'ayodhya_kanda',
    lakshayFile: '02_Ayodhya_Kanda.json',
    gitapressFile: 'Valmiki_Ramayan_ayodhyakanda.json',
    summary: 'The Book of Ayodhyā: preparations for Rāma’s consecration, Kaikeyī’s two boons, Rāma’s steadfast exile with Sītā and Lakṣmaṇa, Daśaratha’s passing, and Bharata’s pādukā-rājya at Nandigrāma.',
  },
  {
    id: 'aranya',
    number: 3,
    nameIAST: 'Araṇya Kāṇḍa',
    nameEnglish: 'Aranya Kanda',
    nameDevanagari: 'अरण्यकाण्डम्',
    nameTelugu: 'అరణ్యకాండము',
    svenSanFile: 'aranyakanda_all.json',
    svenTransDir: 'aranya_kanda',
    lakshayFile: '03_Aranya_Kanda.json',
    gitapressFile: 'Valmiki_Ramayan_Aranyakanda.json',
    summary: 'The Book of the Forest: Daṇḍakāraṇya hermitages, Agastya’s counsel, Pañcavaṭī, Śūrpaṇakhā, Mārīca’s golden deer illusion, Rāvaṇa’s abduction of Sītā, Jaṭāyu’s valor, and Śabarī’s devotion.',
  },
  {
    id: 'kishkindha',
    number: 4,
    nameIAST: 'Kiṣkindhā Kāṇḍa',
    nameEnglish: 'Kishkindha Kanda',
    nameDevanagari: 'किष्किन्धाकाण्डम्',
    nameTelugu: 'కిష్కింధాకాండము',
    svenSanFile: 'kishkindhakanda_all.json',
    svenTransDir: 'kishkindha_kanda',
    lakshayFile: '04_Kishkindha_Kanda.json',
    gitapressFile: 'Valmiki_Ramayan_Kishkindhakanda.json',
    summary: 'The Book of Kiṣkindhā: Rāma’s alliance with Sugrīva and Hanumān at Ṛṣyamūka, the Vāli episode, the monsoon vigil at Prasravaṇa, and the southern search expedition to Mahendragiri.',
  },
  {
    id: 'sundara',
    number: 5,
    nameIAST: 'Sundara Kāṇḍa',
    nameEnglish: 'Sundara Kanda',
    nameDevanagari: 'सुन्दरकाण्डम्',
    nameTelugu: 'సుందరకాండము',
    svenSanFile: 'sundarakanda_all.json',
    svenTransDir: 'sundara_kanda',
    lakshayFile: '05_Sundara_Kanda.json',
    gitapressFile: 'Valmiki_Ramayan_Sundarakanda.json',
    summary: 'The Book of Beauty: Hanumān’s leap across the ocean to Laṅkā, discovery of Sītā in Aśokavāṭikā, the Cūḍāmaṇi token, counsel to Rāvaṇa, and the burning of Laṅkā.',
  },
  {
    id: 'yuddha',
    number: 6,
    nameIAST: 'Yuddha Kāṇḍa',
    nameEnglish: 'Yuddha Kanda',
    nameDevanagari: 'युद्धकाण्डम्',
    nameTelugu: 'యుద్ధకాండము',
    svenSanFile: 'yudhhakanda_all.json',
    svenTransDir: 'yuddha_kanda',
    lakshayFile: '06_Yuddha_Kanda.json',
    gitapressFile: 'Valmiki_Ramayan_Yuddhakanda.json',
    summary: 'The Book of War: Vibhīṣaṇa-śaraṇāgati, Setu-bandhana across the ocean, the great siege of Laṅkā, Kumbhakarṇa, Indrajit, Rāma-Rāvaṇa combat, Agni-parīkṣā, and Śrī Rāma Paṭṭābhiṣeka.',
  },
  {
    id: 'uttara',
    number: 7,
    nameIAST: 'Uttara Kāṇḍa',
    nameEnglish: 'Uttara Kanda',
    nameDevanagari: 'उत्तरकाण्डम्',
    nameTelugu: 'ఉత్తరకాండము',
    svenSanFile: 'uttarakanda_all.json',
    svenTransDir: 'uttara_kanda',
    lakshayFile: '07_Uttara_Kanda.json',
    gitapressFile: 'Valmiki_Ramayan_Uttarakanda.json',
    summary: 'The Final Book: Origins of Rāvaṇa and Hanumān, Rāmarājya governance, Lava and Kuśa reciting the Rāmāyaṇa at Vālmīki’s hermitage, and the final ascent.',
  },
];

const SRC_ROOT = '/tmp/ramayana_sources';
const OUT_DIR = path.resolve(process.cwd(), 'data');
const KANDA_OUT_DIR = path.join(OUT_DIR, 'kandas');

function cleanText(s: unknown): string {
  if (typeof s !== 'string') return '';
  return s.replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
}

function readJsonIfExists(filePath: string): any {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function loadTranslationChapters(langDir: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!fs.existsSync(langDir)) return map;
  const files = fs.readdirSync(langDir).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    const data = readJsonIfExists(path.join(langDir, file));
    if (!data) continue;
    const chapter = Number(data.chapter || file.replace(/\D+/g, ''));
    if (!chapter || !data.verses) continue;
    for (const [k, v] of Object.entries(data.verses)) {
      const shlokaNum = Number(k);
      if (!Number.isNaN(shlokaNum) && typeof v === 'string' && v.trim()) {
        map.set(`${chapter}:${shlokaNum}`, cleanText(v));
      }
    }
  }
  return map;
}

function run() {
  fs.mkdirSync(KANDA_OUT_DIR, { recursive: true });

  const kandaMetas: KandaMetadata[] = [];
  let totalShlokas = 0;
  let totalSargas = 0;

  const sourceCounts: Record<SourceRepoId, number> = {
    venkatreddy: 0,
    iitk_shloka_dataset: 0,
    gitapress: 0,
  };

  for (const spec of KANDA_SPECS) {
    console.log(`Processing ${spec.nameIAST}...`);
    const verseMap = new Map<string, UnifiedShloka>();
    const sargaSet = new Set<number>();
    const sargaHeadings = new Map<number, string>();

    const ensureVerse = (sarga: number, shloka: number): UnifiedShloka => {
      const key = `${sarga}:${shloka}`;
      sargaSet.add(sarga);
      let entry = verseMap.get(key);
      if (!entry) {
        entry = {
          id: `${spec.number}.${sarga}.${shloka}`,
          kandaId: spec.id,
          kandaNumber: spec.number,
          kandaName: spec.nameIAST,
          sarga,
          shloka,
          sanskritDevanagari: '',
          sanskritIAST: '',
          sanskritTeluguScript: '',
          wordByWord: '',
          englishTranslation: '',
          sources: [],
        };
        verseMap.set(key, entry);
      }
      return entry;
    };

    const addSource = (entry: UnifiedShloka, src: SourceRepoId) => {
      if (!entry.sources.includes(src)) {
        entry.sources.push(src);
        sourceCounts[src]++;
      }
    };

    // 1. Load Lakshay / Ashutosh-Vijay Valmiki Ramayan Dataset (IITK-derived critical corpus)
    const lakshayPath = path.join(SRC_ROOT, 'lakshay/data/kandas', spec.lakshayFile);
    const lakshayRows: any[] = readJsonIfExists(lakshayPath) || [];
    for (const row of lakshayRows) {
      const sarga = Number(row.sarga);
      const shloka = Number(row.shloka);
      if (!sarga || Number.isNaN(shloka) || shloka <= 0) continue;
      const entry = ensureVerse(sarga, shloka);
      const san = cleanText(row.shloka_text);
      const iast = cleanText(row.transliteration);
      const wbw = cleanText(row.translation);
      const exp = cleanText(row.explanation);

      if (san && !entry.sanskritDevanagari) entry.sanskritDevanagari = san;
      if (iast && !entry.sanskritIAST) entry.sanskritIAST = iast;
      if (wbw && !entry.wordByWord) entry.wordByWord = wbw;
      if (exp && !entry.englishTranslation) entry.englishTranslation = exp;
      addSource(entry, 'iitk_shloka_dataset');
    }

    // 2. Load Gita Press Dataset
    const gitapressPath = path.join(SRC_ROOT, 'gitapress/data', spec.gitapressFile);
    const gitapressRows: any[] = readJsonIfExists(gitapressPath) || [];
    for (const row of gitapressRows) {
      const sarga = Number(row.sarga);
      const start = Number(row.shloka_start);
      const end = Number(row.shloka_end || start);
      if (!sarga) continue;

      if (start === 0) {
        const heading = cleanText(row.explanation);
        if (heading) sargaHeadings.set(sarga, heading);
        continue;
      }

      const san = cleanText(row.shloka_text);
      const exp = cleanText(row.explanation);
      for (let s = start; s <= Math.max(start, end); s++) {
        const entry = ensureVerse(sarga, s);
        if (!entry.sanskritDevanagari && san) entry.sanskritDevanagari = san;
        if (!entry.englishTranslation && exp) {
          entry.englishTranslation = exp;
        } else if (exp && entry.englishTranslation && exp !== entry.englishTranslation) {
          if (!entry.englishSecondary) entry.englishSecondary = exp;
        }
        addSource(entry, 'gitapress');
      }
    }

    // 3. Load Venkatreddy Corpus (Sanskrit + English + Telugu + Hindi)
    const svenSanPath = path.join(SRC_ROOT, 'svenkatreddy/san', spec.svenSanFile);
    const svenSanJson = readJsonIfExists(svenSanPath);
    if (svenSanJson) {
      const topKey = Object.keys(svenSanJson)[0];
      const chapters: any[] = svenSanJson[topKey]?.chapters || [];
      for (const ch of chapters) {
        const sarga = Number(ch.chapter_number);
        const slokas: string[] = Array.isArray(ch.slokas) ? ch.slokas : [];
        slokas.forEach((txt, idx) => {
          const shlokaNum = idx + 1;
          const cleaned = cleanText(txt);
          if (!cleaned) return;
          const entry = ensureVerse(sarga, shlokaNum);
          if (!entry.sanskritDevanagari) entry.sanskritDevanagari = cleaned;
          addSource(entry, 'venkatreddy');
        });
      }
    }

    const enMap = loadTranslationChapters(path.join(SRC_ROOT, 'svenkatreddy/translations/en', spec.svenTransDir));
    const teMap = loadTranslationChapters(path.join(SRC_ROOT, 'svenkatreddy/translations/te', spec.svenTransDir));
    const hiMap = loadTranslationChapters(path.join(SRC_ROOT, 'svenkatreddy/translations/hi', spec.svenTransDir));

    for (const [key, val] of enMap.entries()) {
      const [sarga, shloka] = key.split(':').map(Number);
      const entry = ensureVerse(sarga, shloka);
      if (!entry.englishTranslation) {
        entry.englishTranslation = val;
      } else if (!entry.englishSecondary && val !== entry.englishTranslation) {
        entry.englishSecondary = val;
      }
      addSource(entry, 'venkatreddy');
    }

    for (const [key, val] of teMap.entries()) {
      const [sarga, shloka] = key.split(':').map(Number);
      const entry = ensureVerse(sarga, shloka);
      entry.teluguTranslation = val;
      addSource(entry, 'venkatreddy');
    }

    for (const [key, val] of hiMap.entries()) {
      const [sarga, shloka] = key.split(':').map(Number);
      const entry = ensureVerse(sarga, shloka);
      entry.hindiTranslation = val;
      addSource(entry, 'venkatreddy');
    }

    // Finalize transliterations & sort
    const verses = Array.from(verseMap.values())
      .filter((v) => v.sanskritDevanagari || v.englishTranslation || v.teluguTranslation)
      .sort((a, b) => (a.sarga !== b.sarga ? a.sarga - b.sarga : a.shloka - b.shloka));

    for (const v of verses) {
      if (v.sanskritDevanagari && !v.sanskritIAST) {
        v.sanskritIAST = devanagariToIAST(v.sanskritDevanagari);
      }
      if (v.sanskritDevanagari) {
        v.sanskritTeluguScript = devanagariToTelugu(v.sanskritDevanagari);
      }
      const heading = sargaHeadings.get(v.sarga);
      if (heading) v.sargaHeading = heading;
    }

    const outFile = path.join(KANDA_OUT_DIR, `${spec.number}_${spec.id}.json`);
    fs.writeFileSync(outFile, JSON.stringify(verses));

    const sargaCount = sargaSet.size;
    totalSargas += sargaCount;
    totalShlokas += verses.length;

    kandaMetas.push({
      id: spec.id,
      number: spec.number,
      nameIAST: spec.nameIAST,
      nameEnglish: spec.nameEnglish,
      nameDevanagari: spec.nameDevanagari,
      nameTelugu: spec.nameTelugu,
      sargaCount,
      shlokaCount: verses.length,
      summary: spec.summary,
    });

    console.log(`  -> ${spec.nameIAST}: ${sargaCount} sargas, ${verses.length} shlokas`);
  }

  const manifest: CorpusManifest = {
    totalShlokas,
    totalSargas,
    kandas: kandaMetas,
    sources: [
      {
        id: 'venkatreddy',
        title: 'Venkatreddy Multi-Language Vālmīki Rāmāyaṇa Digital Corpus',
        repository: 'https://github.com/svenkatreddy/Ramayana_Book',
        languages: ['Sanskrit (Devanagari)', 'English', 'Telugu (తెలుగు)', 'Hindi (हिन्दी)'],
        description: 'Chapter-by-chapter Sanskrit text paired with Telugu Wikisource / IIT Kanpur / Gita Press Telugu, English, and Hindi editions.',
        verseCount: sourceCounts.venkatreddy,
      },
      {
        id: 'iitk_shloka_dataset',
        title: 'Valmiki Ramayana Structured Shloka & Pratipadārtha Dataset',
        repository: 'https://github.com/lakshaykumar-smartdata/Valmiki_Ramayan_Dataset',
        languages: ['Sanskrit (Devanagari)', 'IAST Transliteration', 'Word-by-Word Gloss', 'English'],
        description: 'Complete 7-Kāṇḍa shloka corpus with standardized IAST transliteration, word-for-word Sanskrit-to-English glosses, and verse explanations.',
        verseCount: sourceCounts.iitk_shloka_dataset,
      },
      {
        id: 'gitapress',
        title: 'Gita Press Gorakhpur Vālmīki Rāmāyaṇa Critical Corpus',
        repository: 'https://github.com/satishsanthanam/gitabookpress_valmiki_ramayan',
        languages: ['Sanskrit (Devanagari)', 'English Scholarly Prose', 'Sarga Summaries'],
        description: 'Cleaned Gita Press edition providing sarga-level thematic headings, Sanskrit text, and traditional scholarly English prose.',
        verseCount: sourceCounts.gitapress,
      },
    ],
    builtAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`\nCorpus unification complete: ${totalShlokas} shlokas across ${totalSargas} sargas.`);
}

run();
