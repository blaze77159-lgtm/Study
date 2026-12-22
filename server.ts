import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.set('trust proxy', 1);

// Capture raw body for Razorpay webhook HMAC verification
app.use(
  express.json({
    limit: '1mb',
    verify: (req: express.Request & { rawBody?: Buffer }, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

// Simple in-memory rate limiter for sensitive API endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

app.use('/api', (req, res, next) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`${clientIp}:${req.path}`)) {
    res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    return;
  }
  next();
});

app.get('/api/export/android-project.zip', (_req, res) => {
  const zipPath = path.resolve(__dirname, 'public', 'EDU-MASTER-Android-Project.zip');
  if (!fs.existsSync(zipPath)) {
    res.status(404).json({ error: 'Export archive not found. Please regenerate the Android project archive.' });
    return;
  }
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="EDU-MASTER-Android-Project.zip"');
  res.sendFile(zipPath);
});

// Public service configuration status (never exposes secrets)
app.get('/api/config/status', (_req, res) => {
  const razorpayConfigured = Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );
  const webhookConfigured = Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);
  res.json({
    appName: 'EDU MASTER',
    packageName: 'com.kaushik.edumaster',
    razorpay: {
      configured: razorpayConfigured,
      keyId: razorpayConfigured ? process.env.RAZORPAY_KEY_ID : null,
      webhookConfigured,
    },
  });
});

// Razorpay order creation — fails cleanly when credentials are not configured
app.post('/api/payments/razorpay/create-order', async (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    res.status(503).json({
      configured: false,
      error:
        'Razorpay credentials are not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings -> Secrets.',
    });
    return;
  }

  const { amount, currency = 'INR', receipt, notes } = req.body ?? {};
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 10_000_000) {
    res.status(400).json({ error: 'Invalid payment amount.' });
    return;
  }

  try {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(numericAmount * 100), // paise
        currency: String(currency).slice(0, 8),
        receipt: String(receipt || `edumaster_${Date.now()}`).slice(0, 40),
        notes: typeof notes === 'object' && notes !== null ? notes : {},
      }),
    });

    const data = await rzpRes.json();
    if (!rzpRes.ok) {
      res.status(rzpRes.status).json({ error: data?.error?.description || 'Failed to create Razorpay order.' });
      return;
    }
    res.json({ configured: true, order: data, keyId });
  } catch (err) {
    console.error('Razorpay create-order error:', err);
    res.status(500).json({ error: 'Payment gateway request failed.' });
  }
});

// Razorpay signature verification
app.post('/api/payments/razorpay/verify', (req, res) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    res.status(503).json({
      configured: false,
      verified: false,
      error: 'RAZORPAY_KEY_SECRET is not configured.',
    });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string'
  ) {
    res.status(400).json({ verified: false, error: 'Missing required payment verification fields.' });
    return;
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const sigBuf = Buffer.from(razorpay_signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  const verified = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

  if (!verified) {
    res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
    return;
  }

  res.json({ verified: true, orderId: razorpay_order_id, paymentId: razorpay_payment_id });
});

// Razorpay webhook receiver
app.post('/api/payments/razorpay/webhook', (req: express.Request & { rawBody?: Buffer }, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    res.status(503).json({ error: 'RAZORPAY_WEBHOOK_SECRET is not configured.' });
    return;
  }
  const signature = req.headers['x-razorpay-signature'];
  if (typeof signature !== 'string' || !req.rawBody) {
    res.status(400).json({ error: 'Missing webhook signature.' });
    return;
  }
  const expected = crypto.createHmac('sha256', webhookSecret).update(req.rawBody).digest('hex');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }
  res.json({ received: true, event: req.body?.event || 'unknown' });
});

// Deterministic exam evaluation helper (validates payload bounds cleanly)
app.post('/api/tests/evaluate', (req, res) => {
  const { answers, keyMap, negativeMarking = 0 } = req.body ?? {};
  if (typeof answers !== 'object' || answers === null || typeof keyMap !== 'object' || keyMap === null) {
    res.status(400).json({ error: 'Invalid evaluation payload.' });
    return;
  }

  const neg = Math.max(0, Math.min(100, Number(negativeMarking) || 0));
  let correctCount = 0;
  let incorrectCount = 0;
  let skippedCount = 0;
  let score = 0;
  let totalMarks = 0;

  const questionIds = Object.keys(keyMap).slice(0, 500);
  for (const qId of questionIds) {
    const meta = keyMap[qId] as { correctIndex?: number; marks?: number };
    const marks = Math.max(0, Math.min(100, Number(meta?.marks) || 1));
    totalMarks += marks;
    const selected = answers[qId];
    if (selected === undefined || selected === null || selected === -1) {
      skippedCount += 1;
    } else if (Number(selected) === Number(meta?.correctIndex)) {
      correctCount += 1;
      score += marks;
    } else {
      incorrectCount += 1;
      score -= neg;
    }
  }

  const attempted = correctCount + incorrectCount;
  const accuracy = attempted > 0 ? Math.round((correctCount / attempted) * 100) : 0;

  res.json({
    score: Number(score.toFixed(2)),
    totalMarks: Number(totalMarks.toFixed(2)),
    correctCount,
    incorrectCount,
    skippedCount,
    accuracy,
  });
});

// Vite dev middleware or static dist serving
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EDU MASTER server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EDU MASTER server:', err);
  process.exit(1);
});
