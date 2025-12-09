/**
 * 统计数据路由
 * Statistics Routes
 */

import { Router } from 'express';
import { Op } from 'sequelize';
import { User, Session, Message, Attachment, Statistics } from '../models/index.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import sequelize from '../database/config.js';

const router = Router();

/**
 * GET /api/stats
 * 获取统计数据
 * - 管理员: 返回平台统计数据
 * - 普通用户: 仅返回个人统计数据
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    // 用户自己的统计
    const userStats = await getUserStats(req.userId);
    
    // 检查用户角色
    const isAdmin = req.user && req.user.role === 'admin';
    
    if (isAdmin) {
      // 管理员可以看到平台统计数据
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // 总体统计
      const totalUsers = await User.count();
      const totalSessions = await Session.count({ where: { is_deleted: false } });
      const totalMessages = await Message.count();
      const totalImages = await Attachment.count();
      
      // 今日统计
      const newUsers = await User.count({
        where: { created_at: { [Op.gte]: today } }
      });
      const newSessions = await Session.count({
        where: {
          created_at: { [Op.gte]: today },
          is_deleted: false
        }
      });
      const newMessages = await Message.count({
        where: { created_at: { [Op.gte]: today } }
      });
      const newImages = await Attachment.count({
        where: { created_at: { [Op.gte]: today } }
      });
      
      res.json({
        stats: {
          total_users: totalUsers,
          new_users: newUsers,
          total_sessions: totalSessions,
          new_sessions: newSessions,
          total_messages: totalMessages,
          new_messages: newMessages,
          total_images: totalImages,
          new_images: newImages
        },
        user: userStats,
        isAdmin: true
      });
    } else {
      // 普通用户只能看到自己的统计
      res.json({
        user: userStats,
        isAdmin: false
      });
    }
    
  } catch (error) {
    console.error('获取统计数据错误:', error);
    res.status(500).json({
      error: '获取统计数据失败',
      code: 'STATS_ERROR'
    });
  }
});

/**
 * GET /api/stats/dashboard
 * 管理员仪表盘（仅管理员可访问）
 */
router.get('/dashboard', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // 总体统计
    const totalUsers = await User.count();
    const totalSessions = await Session.count({ where: { is_deleted: false } });
    const totalMessages = await Message.count();
    const totalAttachments = await Attachment.count();
    
    // 今日统计
    const todayUsers = await User.count({
      where: {
        created_at: { [Op.gte]: today }
      }
    });
    const todaySessions = await Session.count({
      where: {
        created_at: { [Op.gte]: today },
        is_deleted: false
      }
    });
    const todayMessages = await Message.count({
      where: {
        created_at: { [Op.gte]: today }
      }
    });
    
    // 存储使用情况
    const storage = await Attachment.getStorageUsage();
    
    // 最近7天趋势
    const recentStats = await Statistics.getRecentDays(7);
    
    // 活跃用户排行（按消息数）
    const activeUsers = await getActiveUsersRanking(7, 10);
    
    // 模型使用统计
    const modelUsage = await getModelUsageStats();
    
    res.json({
      overview: {
        totalUsers,
        totalSessions,
        totalMessages,
        totalAttachments,
        storage
      },
      today: {
        newUsers: todayUsers,
        newSessions: todaySessions,
        newMessages: todayMessages
      },
      trends: recentStats,
      activeUsers,
      modelUsage
    });
    
  } catch (error) {
    console.error('获取仪表盘数据错误:', error);
    res.status(500).json({
      error: '获取仪表盘数据失败',
      code: 'DASHBOARD_ERROR'
    });
  }
});

/**
 * GET /api/stats/trends
 * 获取趋势数据
 */
router.get('/trends', authenticateToken, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const daysNum = Math.min(parseInt(days), 90); // 最多90天
    
    const stats = await Statistics.getRecentDays(daysNum);
    
    // 如果没有足够的历史数据，补充空数据
    const result = [];
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysNum);
    
    const statsMap = new Map();
    stats.forEach(s => statsMap.set(s.date, s));
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const existing = statsMap.get(dateStr);
      
      if (existing) {
        result.push(existing);
      } else {
        result.push({
          date: dateStr,
          total_users: 0,
          new_users: 0,
          total_sessions: 0,
          new_sessions: 0,
          total_messages: 0,
          new_messages: 0,
          total_images: 0,
          new_images: 0
        });
      }
    }
    
    res.json({
      trends: result,
      period: {
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0],
        days: daysNum
      }
    });
    
  } catch (error) {
    console.error('获取趋势数据错误:', error);
    res.status(500).json({
      error: '获取趋势数据失败',
      code: 'TRENDS_ERROR'
    });
  }
});

/**
 * GET /api/stats/user/:userId
 * 获取指定用户的统计（管理员功能）
 */
router.get('/user/:userId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({
        error: '用户不存在',
        code: 'USER_NOT_FOUND'
      });
    }
    
    const stats = await getUserStats(userId);
    
    res.json({
      user: user.toSafeJSON(),
      stats
    });
    
  } catch (error) {
    console.error('获取用户统计错误:', error);
    res.status(500).json({
      error: '获取用户统计失败',
      code: 'USER_STATS_ERROR'
    });
  }
});

/**
 * POST /api/stats/refresh
 * 刷新统计数据（管理员功能）
 */
router.post('/refresh', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    // 计算各项累计数据
    const totalUsers = await User.count();
    const totalSessions = await Session.count({ where: { is_deleted: false } });
    const totalMessages = await Message.count();
    const totalImages = await Attachment.count();
    
    // 计算今日新增
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    
    const newUsers = await User.count({
      where: { created_at: { [Op.gte]: todayStart } }
    });
    const newSessions = await Session.count({
      where: { 
        created_at: { [Op.gte]: todayStart },
        is_deleted: false
      }
    });
    const newMessages = await Message.count({
      where: { created_at: { [Op.gte]: todayStart } }
    });
    const newImages = await Attachment.count({
      where: { created_at: { [Op.gte]: todayStart } }
    });
    
    // 更新或创建今日统计记录
    await Statistics.upsert({
      date: today,
      total_users: totalUsers,
      new_users: newUsers,
      total_sessions: totalSessions,
      new_sessions: newSessions,
      total_messages: totalMessages,
      new_messages: newMessages,
      total_images: totalImages,
      new_images: newImages
    });
    
    res.json({
      message: '统计数据已刷新',
      date: today,
      stats: {
        totalUsers,
        newUsers,
        totalSessions,
        newSessions,
        totalMessages,
        newMessages,
        totalImages,
        newImages
      }
    });
    
  } catch (error) {
    console.error('刷新统计数据错误:', error);
    res.status(500).json({
      error: '刷新统计数据失败',
      code: 'REFRESH_ERROR'
    });
  }
});

// =====================
// 辅助函数
// =====================

/**
 * 获取用户统计数据
 */
async function getUserStats(userId) {
  const sessionCount = await Session.count({
    where: { user_id: userId, is_deleted: false }
  });
  
  // 获取用户所有会话ID
  const sessions = await Session.findAll({
    where: { user_id: userId },
    attributes: ['id']
  });
  const sessionIds = sessions.map(s => s.id);
  
  let messageCount = 0;
  let userMessageCount = 0;
  let modelMessageCount = 0;
  
  if (sessionIds.length > 0) {
    messageCount = await Message.count({
      where: { session_id: { [Op.in]: sessionIds } }
    });
    userMessageCount = await Message.count({
      where: { 
        session_id: { [Op.in]: sessionIds },
        role: 'user'
      }
    });
    modelMessageCount = await Message.count({
      where: { 
        session_id: { [Op.in]: sessionIds },
        role: 'model'
      }
    });
  }
  
  const attachmentCount = await Attachment.count({
    where: { user_id: userId }
  });
  
  const storage = await Attachment.getStorageUsage(userId);
  
  return {
    sessions: sessionCount,
    messages: {
      total: messageCount,
      user: userMessageCount,
      model: modelMessageCount
    },
    attachments: attachmentCount,
    storage
  };
}

/**
 * 获取活跃用户排行
 */
async function getActiveUsersRanking(days = 7, limit = 10) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  // 使用原始SQL查询来获取排行
  const [results] = await sequelize.query(`
    SELECT 
      u.id,
      u.username,
      COUNT(m.id) as message_count
    FROM users u
    LEFT JOIN sessions s ON s.user_id = u.id AND s.is_deleted = 0
    LEFT JOIN messages m ON m.session_id = s.id AND m.created_at >= :startDate
    GROUP BY u.id
    ORDER BY message_count DESC
    LIMIT :limit
  `, {
    replacements: { 
      startDate: startDate.toISOString(),
      limit 
    }
  });
  
  return results;
}

/**
 * 获取模型使用统计
 */
async function getModelUsageStats() {
  const [results] = await sequelize.query(`
    SELECT 
      model_id,
      COUNT(*) as session_count
    FROM sessions
    WHERE is_deleted = 0 AND model_id IS NOT NULL
    GROUP BY model_id
    ORDER BY session_count DESC
    LIMIT 10
  `);
  
  return results;
}

export default router;