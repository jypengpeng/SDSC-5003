/**
 * 路由索引
 * Routes Index
 */

import { Router } from 'express';
import authRoutes from './auth.js';
import sessionRoutes from './sessions.js';
import uploadRoutes from './upload.js';
import searchRoutes from './search.js';
import statsRoutes from './stats.js';

const router = Router();

// API 路由
router.use('/auth', authRoutes);
router.use('/sessions', sessionRoutes);
router.use('/upload', uploadRoutes);
router.use('/search', searchRoutes);
router.use('/stats', statsRoutes);

// API 健康检查
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '2.0.0'
  });
});

export default router;