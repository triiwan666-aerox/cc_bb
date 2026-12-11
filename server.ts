import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '5mb' }));

function isValidAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'script.google.com' ||
      parsed.hostname === 'script.googleusercontent.com'
    );
  } catch {
    return false;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.post('/api/apps-script/proxy', async (req, res) => {
  const { webAppUrl, secret, action, payload } = req.body ?? {};

  if (!webAppUrl || typeof webAppUrl !== 'string' || !isValidAppsScriptUrl(webAppUrl)) {
    res.status(400).json({
      ok: false,
      error: 'URL Web App Apps Script tidak valid. Pastikan URL diawali https://script.google.com/macros/s/.../exec',
    });
    return;
  }

  if (!action || typeof action !== 'string') {
    res.status(400).json({ ok: false, error: 'Parameter action wajib diisi.' });
    return;
  }

  try {
    const upstreamResponse = await fetch(webAppUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      redirect: 'follow',
      body: JSON.stringify({
        secret: typeof secret === 'string' ? secret : '',
        action,
        payload: payload ?? {},
      }),
    });

    const text = await upstreamResponse.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Respons dari Apps Script bukan JSON valid. Pastikan Web App di-deploy dengan akses "Anyone" (Siapa saja).',
        rawPreview: text.slice(0, 300),
      });
      return;
    }

    res.status(upstreamResponse.ok ? 200 : upstreamResponse.status).json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script';
    res.status(502).json({ ok: false, error: message });
  }
});

app.post('/api/wa/dispatch', async (req, res) => {
  const { provider, apiToken, phone, message, customWebhookUrl } = req.body ?? {};

  if (!phone || typeof phone !== 'string' || !message || typeof message !== 'string') {
    res.status(400).json({ ok: false, error: 'Nomor WhatsApp dan isi pesan wajib diisi.' });
    return;
  }

  const normalizedPhone = phone.replace(/[^\d]/g, '').replace(/^0/, '62');

  if (!provider || provider === 'simulator') {
    res.json({
      ok: true,
      mode: 'simulator',
      phone: normalizedPhone,
      messageId: `sim_${Date.now()}`,
      dispatchedAt: new Date().toISOString(),
    });
    return;
  }

  if (provider === 'fonnte') {
    if (!apiToken || typeof apiToken !== 'string') {
      res.status(400).json({ ok: false, error: 'Token API Fonnte belum diisi.' });
      return;
    }
    try {
      const formBody = new URLSearchParams();
      formBody.set('target', normalizedPhone);
      formBody.set('message', message);

      const response = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: apiToken,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });
      const data = await response.json();
      res.status(response.ok ? 200 : 502).json({ ok: Boolean(data?.status ?? response.ok), data });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'Gagal memanggil API Fonnte' });
    }
    return;
  }

  if (provider === 'wablas') {
    if (!apiToken || typeof apiToken !== 'string') {
      res.status(400).json({ ok: false, error: 'Token API Wablas belum diisi.' });
      return;
    }
    try {
      const response = await fetch('https://pati.wablas.com/api/send-message', {
        method: 'POST',
        headers: {
          Authorization: apiToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone: normalizedPhone,
          message,
        }),
      });
      const data = await response.json();
      res.status(response.ok ? 200 : 502).json({ ok: Boolean(data?.status ?? response.ok), data });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'Gagal memanggil API Wablas' });
    }
    return;
  }

  if (provider === 'custom_webhook') {
    if (!customWebhookUrl || typeof customWebhookUrl !== 'string') {
      res.status(400).json({ ok: false, error: 'URL Webhook Gateway belum diisi.' });
      return;
    }
    try {
      const parsed = new URL(customWebhookUrl);
      if (parsed.protocol !== 'https:') {
        res.status(400).json({ ok: false, error: 'URL Webhook harus menggunakan HTTPS.' });
        return;
      }
      const response = await fetch(customWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiToken ? { Authorization: `Bearer ${apiToken}` } : {}),
        },
        body: JSON.stringify({
          phone: normalizedPhone,
          message,
          timestamp: new Date().toISOString(),
        }),
      });
      const text = await response.text();
      res.status(response.ok ? 200 : 502).json({ ok: response.ok, responseText: text.slice(0, 300) });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'Gagal memanggil Webhook WA' });
    }
    return;
  }

  res.status(400).json({ ok: false, error: 'Provider WA tidak dikenali.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SheetFlow CRM server listening on http://localhost:${PORT}`);
  });
}

startServer();
