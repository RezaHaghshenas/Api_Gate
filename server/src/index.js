import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { initDatabase } from './db.js';
import authRoutes from './routes/auth.js';
import customerRoutes from './routes/customer.js';
import adminRoutes from './routes/admin.js';
import gatewayRoutes from './routes/gateway.js';
import mockUpstreamRoutes from './routes/mockUpstream.js';

const PORT = Number(process.env.PORT || 4000);
initDatabase(PORT);

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'API-Gate Switch', timestamp: new Date().toISOString() });
});

// Core routes
app.use('/api/auth', authRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/gateway/v1', gatewayRoutes);
app.use('/mock-upstream', mockUpstreamRoutes);

// Serve built frontend in production / single-port demo
const clientDist = path.resolve(process.cwd(), 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/gateway/') || req.path.startsWith('/mock-upstream/')) {
      return next();
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`🚀 API-Gate Switch & Backend running on http://localhost:${PORT}`);
});
