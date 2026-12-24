const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { testConnection } = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// 1. Security headers (protects against common browser attacks)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// 2. Allow requests from the React frontend
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// 3. Log HTTP requests in the terminal (e.g. GET /api/health 200)
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// 4. Parse JSON request bodies (with rawBody kept for Razorpay webhooks later)
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));

// 5. General API rate limit (protects against spam/abuse)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
});
app.use('/api', apiLimiter);

// 6. Serve uploaded product images statically
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// 7. Health-check route (lets us verify the server & MySQL are working)
app.get('/api/health', async (_req, res) => {
  const dbStatus = await testConnection();
  res.json({
    success: true,
    service: 'ShopSphere API',
    status: 'running',
    environment: process.env.NODE_ENV || 'development',
    database: dbStatus.ok ? 'connected' : 'not_connected',
    ...(dbStatus.ok ? {} : { databaseNote: dbStatus.error }),
    timestamp: new Date().toISOString(),
  });
});

// Root route
app.get('/', (_req, res) => {
  res.json({
    name: 'ShopSphere E-Commerce API',
    version: '1.0.0',
    health: '/api/health',
  });
});

// Feature routes
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const shopRoutes = require('./routes/shopRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');

app.use('/api/auth', authRoutes);
app.use('/api', productRoutes);
app.use('/api', shopRoutes);
app.use('/api', orderRoutes);
app.use('/api/admin', adminRoutes);

// 8. 404 & Error handlers (must always be last)
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
