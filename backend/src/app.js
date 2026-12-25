const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// CORS: explicit allow-list only. Never open in production.
const rawCors = String(env.corsOrigin || '').trim();
const corsOrigin = rawCors.split(',').map(s => s.trim()).filter(s => s && s !== '*');
const corsOptions = {
  origin: corsOrigin,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Content-Disposition'],
  credentials: true,
  optionsSuccessStatus: 204,
  maxAge: 86400,
};
app.use(cors(corsOptions));

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan(':method :status :response-time ms'));
app.use(rateLimit({ windowMs: 60 * 1000, max: 200 }));

app.get('/health', (req, res) => res.json({ ok: true, ai: !!env.sarvam.apiKey }));

app.use('/auth', require('./routes/auth'));
app.use('/profile', require('./routes/profile'));
app.use('/transactions', require('./routes/transactions'));
app.use('/budgets', require('./routes/budgets'));
app.use('/jars', require('./routes/jars'));
app.use('/goals', require('./routes/goals'));
app.use('/simulation', require('./routes/simulation'));
app.use('/reports', require('./routes/reports'));
app.use('/statements', require('./routes/statements'));
app.use('/export', require('./routes/export'));
app.use('/agent', require('./routes/agent'));

app.use(errorHandler);
module.exports = app;
