import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { ramayanaEngine } from './src/server/ramayanaEngine';
import { ConversationManager } from './src/server/conversationManager';
import { transliterateAllScripts, type ScholarlyLanguage } from './src/shared/linguistics';
import type { KandaId } from './src/shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '1mb' }));

  // Enable CORS on all API routes so external apps anywhere can consume the Ramayana AI APIs
  app.use('/api', (req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // Load unified corpus + train/load SGNS & MLP neural weights
  const dataDir = path.resolve(__dirname, 'data');
  ramayanaEngine.loadCorpus(dataDir);

  const conversationManager = new ConversationManager({
    storageDir: path.join(dataDir, 'conversations'),
    verifyVerseId: (verseId) => Boolean(ramayanaEngine.getVerseById(verseId)),
  });

  // --- Shared Route Handlers ---
  const handleQuery = (req: express.Request, res: express.Response) => {
    const { query, language } = req.body as {
      query?: string;
      language?: ScholarlyLanguage;
    };
    if (typeof query !== 'string') {
      return res.status(400).json({ error: 'Query string is required' });
    }
    const allowedLangs: ScholarlyLanguage[] = ['en', 'te', 'sa', 'hi'];
    const prefLang = language && allowedLangs.includes(language) ? language : undefined;
    const result = ramayanaEngine.query(query, prefLang);
    res.json(result);
  };

  const handleSemanticSearch = (req: express.Request, res: express.Response) => {
    const { query, topK } = req.body as { query?: string; topK?: number };
    if (typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Query string is required' });
    }
    const limit = Math.min(25, Math.max(1, Number(topK || 8)));
    const matches = ramayanaEngine.semanticSearch(query, limit);
    res.json({ query, count: matches.length, matches });
  };

  const handleVerse = (req: express.Request, res: express.Response) => {
    const verse = ramayanaEngine.getVerseById(req.params.id);
    if (!verse) {
      return res.status(404).json({ error: `Verse ${req.params.id} not found` });
    }
    res.json(verse);
  };

  const handleSarga = (req: express.Request, res: express.Response) => {
    const kandaId = req.params.kandaId as KandaId;
    const sarga = Number(req.params.sarga);
    if (!sarga || Number.isNaN(sarga)) {
      return res.status(400).json({ error: 'Invalid sarga number' });
    }
    const verses = ramayanaEngine.getSarga(kandaId, sarga);
    if (verses.length === 0) {
      return res.status(404).json({ error: `Sarga ${sarga} not found in ${kandaId}` });
    }
    res.json({ kandaId, sarga, verses });
  };

  const handleTransliterate = (req: express.Request, res: express.Response) => {
    const { text } = req.body as { text?: string };
    if (typeof text !== 'string') {
      return res.status(400).json({ error: 'Text string is required' });
    }
    res.json(transliterateAllScripts(text.slice(0, 1200)));
  };

  // --- Internal UI API Routes ---
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      ready: ramayanaEngine.isReady(),
      totalShlokas: ramayanaEngine.getManifest().totalShlokas,
      neuralModel: ramayanaEngine.getNeuralModelStats(),
    });
  });

  app.get('/api/manifest', (_req, res) => {
    try {
      res.json(ramayanaEngine.getManifest());
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to read manifest' });
    }
  });

  app.get('/api/kanda/:kandaId/sargas', (req, res) => {
    const kandaId = req.params.kandaId as KandaId;
    const sargas = ramayanaEngine.getKandaSargas(kandaId);
    if (sargas.length === 0) {
      return res.status(404).json({ error: `Unknown or empty kanda: ${kandaId}` });
    }
    res.json({ kandaId, sargas });
  });

  app.get('/api/sarga/:kandaId/:sarga', handleSarga);
  app.get('/api/verse/:id', handleVerse);
  app.post('/api/query', handleQuery);
  app.post('/api/transliterate', handleTransliterate);

  // --- Persistent Conversation Memory APIs ---
  app.get('/api/conversations', (req, res) => {
    try {
      const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
      res.json({ conversations: conversationManager.listConversations(limit) });
    } catch {
      res.status(500).json({ error: 'Failed to list conversations' });
    }
  });

  app.post('/api/conversations', (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        title?: unknown;
        maxMessages?: unknown;
      };
      if (body.title !== undefined && typeof body.title !== 'string') {
        return res.status(400).json({ error: 'title must be a string' });
      }
      if (
        body.maxMessages !== undefined &&
        (typeof body.maxMessages !== 'number' ||
          !Number.isFinite(body.maxMessages) ||
          body.maxMessages < 2 ||
          body.maxMessages > 200)
      ) {
        return res.status(400).json({ error: 'maxMessages must be a number between 2 and 200' });
      }
      const conversation = conversationManager.createConversation({
        title: typeof body.title === 'string' ? body.title : undefined,
        maxMessages: typeof body.maxMessages === 'number' ? body.maxMessages : undefined,
      });
      res.status(201).json(conversation);
    } catch {
      res.status(500).json({ error: 'Failed to create conversation' });
    }
  });

  app.get('/api/conversations/:id', (req, res) => {
    const id = req.params.id;
    if (!conversationManager.isValidId(id)) {
      return res.status(400).json({ error: 'Invalid conversation ID format' });
    }
    const conversation = conversationManager.getConversation(id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json(conversation);
  });

  app.post('/api/conversations/:id/messages', async (req, res) => {
    const id = req.params.id;
    if (!conversationManager.isValidId(id)) {
      return res.status(400).json({ error: 'Invalid conversation ID format' });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      content?: unknown;
      query?: unknown;
      language?: unknown;
    };
    const rawContent =
      typeof body.content === 'string'
        ? body.content
        : typeof body.query === 'string'
          ? body.query
          : null;
    if (rawContent === null || !rawContent.trim()) {
      return res.status(400).json({ error: 'Message content must be a non-empty string' });
    }
    const trimmedContent = rawContent.trim();
    if (trimmedContent.length > 2000) {
      return res.status(400).json({ error: 'Message content exceeds 2000 character limit' });
    }

    const allowedLangs: ScholarlyLanguage[] = ['en', 'te', 'sa', 'hi'];
    let prefLang: ScholarlyLanguage | undefined;
    if (body.language !== undefined && body.language !== null && body.language !== 'auto') {
      if (typeof body.language !== 'string' || !allowedLangs.includes(body.language as ScholarlyLanguage)) {
        return res.status(400).json({ error: 'Unsupported language code' });
      }
      prefLang = body.language as ScholarlyLanguage;
    }

    try {
      const outcome = await conversationManager.runSerialized(id, () => {
        const conversation = conversationManager.getConversation(id);
        if (!conversation) {
          return { notFound: true as const };
        }

        const contextApplied = conversationManager.resolveConversationalContext(
          conversation,
          trimmedContent
        );

        if (contextApplied?.ambiguous === true) {
          const clarification = conversationManager.buildClarificationPrompt(
            trimmedContent,
            contextApplied
          );
          const saved = conversationManager.appendClarificationExchange({
            conversationId: id,
            userContent: trimmedContent,
            clarification,
          });
          return {
            notFound: false as const,
            status: 201,
            payload: {
              needsClarification: true,
              clarification,
              conversation: saved.conversation,
              userMessage: saved.userMessage,
              assistantMessage: saved.assistantMessage,
              scholarlyResponse: null,
              contextApplied,
            },
          };
        }

        const effectiveQuery =
          typeof contextApplied?.effectiveQuery === 'string' && contextApplied.effectiveQuery.trim()
            ? contextApplied.effectiveQuery
            : trimmedContent;

        const scholarlyResponse = ramayanaEngine.query(
          effectiveQuery,
          prefLang,
          contextApplied.retrievalContext
        );
        const assistantContent = conversationManager.formatAssistantContent(scholarlyResponse);

        const saved = conversationManager.appendExchange({
          conversationId: id,
          userContent: trimmedContent,
          assistantContent,
          scholarlyResponse,
        });

        return {
          notFound: false as const,
          status: 201,
          payload: {
            needsClarification: false,
            conversation: saved.conversation,
            userMessage: saved.userMessage,
            assistantMessage: saved.assistantMessage,
            scholarlyResponse,
            contextApplied,
          },
        };
      });

      if (outcome.notFound) {
        return res.status(404).json({ error: 'Conversation not found' });
      }

      res.status(outcome.status).json(outcome.payload);
    } catch {
      res.status(500).json({ error: 'Failed to process conversation message' });
    }
  });

  app.delete('/api/conversations/:id', async (req, res) => {
    const id = req.params.id;
    if (!conversationManager.isValidId(id)) {
      return res.status(400).json({ error: 'Invalid conversation ID format' });
    }
    try {
      const deleted = await conversationManager.runSerialized(id, () =>
        conversationManager.deleteConversation(id)
      );
      if (!deleted) {
        return res.status(404).json({ error: 'Conversation not found' });
      }
      res.json({ deleted: true, id });
    } catch {
      res.status(500).json({ error: 'Failed to delete conversation' });
    }
  });

  // --- Public CORS-Enabled REST API v1 (usable from any external app) ---
  app.get('/api/v1/model-info', (_req, res) => {
    res.json({
      service: 'Ādikāvya Vālmīki Rāmāyaṇa Neural AI API',
      externalAiDependencies: 'none (100% trained & executed locally)',
      corpus: {
        totalShlokas: ramayanaEngine.getManifest().totalShlokas,
        totalSargas: ramayanaEngine.getManifest().totalSargas,
      },
      neuralModel: ramayanaEngine.getNeuralModelStats(),
    });
  });
  app.post('/api/v1/ask', handleQuery);
  app.post('/api/v1/semantic-search', handleSemanticSearch);
  app.get('/api/v1/verse/:id', handleVerse);
  app.get('/api/v1/sarga/:kandaId/:sarga', handleSarga);
  app.post('/api/v1/transliterate', handleTransliterate);

  // --- Vite Dev Middleware or Static Production Serve ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ādikāvya Scholarly AI Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
