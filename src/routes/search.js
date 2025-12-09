/**
 * 搜索路由
 * Search Routes
 */

import { Router } from 'express';
import { Op } from 'sequelize';
import { Message, Session } from '../models/index.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// 所有搜索路由都需要认证
router.use(authenticateToken);

/**
 * GET /api/search
 * 全文搜索消息
 */
router.get('/', async (req, res) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        error: '搜索关键词至少需要2个字符',
        code: 'KEYWORD_TOO_SHORT'
      });
    }
    
    const keyword = q.trim();
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    // 首先获取用户的所有会话ID
    const userSessions = await Session.findAll({
      where: { 
        user_id: req.userId,
        is_deleted: false
      },
      attributes: ['id']
    });
    
    const sessionIds = userSessions.map(s => s.id);
    
    if (sessionIds.length === 0) {
      return res.json({
        messages: [],
        pagination: {
          total: 0,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: 0
        }
      });
    }
    
    // 搜索消息
    const { count, rows } = await Message.findAndCountAll({
      where: {
        session_id: { [Op.in]: sessionIds },
        content: { [Op.like]: `%${keyword}%` }
      },
      include: [{
        model: Session,
        as: 'session',
        attributes: ['id', 'title', 'model_id']
      }],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset
    });
    
    // 高亮关键词
    const highlightedMessages = rows.map(msg => {
      const msgData = msg.get({ plain: true });
      if (msgData.content) {
        // 简单的关键词高亮（前端可以用这个来显示）
        msgData.highlighted_content = msgData.content.replace(
          new RegExp(`(${escapeRegex(keyword)})`, 'gi'),
          '<mark>$1</mark>'
        );
      }
      return msgData;
    });
    
    res.json({
      messages: highlightedMessages,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / parseInt(limit))
      },
      keyword
    });
    
  } catch (error) {
    console.error('搜索错误:', error);
    res.status(500).json({
      error: '搜索失败',
      code: 'SEARCH_ERROR'
    });
  }
});

/**
 * GET /api/search/sessions
 * 搜索会话标题
 */
router.get('/sessions', async (req, res) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;
    
    if (!q || q.trim().length < 1) {
      return res.status(400).json({
        error: '请输入搜索关键词',
        code: 'KEYWORD_REQUIRED'
      });
    }
    
    const keyword = q.trim();
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    const { count, rows } = await Session.findAndCountAll({
      where: {
        user_id: req.userId,
        is_deleted: false,
        title: { [Op.like]: `%${keyword}%` }
      },
      order: [['updated_at', 'DESC']],
      limit: parseInt(limit),
      offset
    });
    
    res.json({
      sessions: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / parseInt(limit))
      },
      keyword
    });
    
  } catch (error) {
    console.error('会话搜索错误:', error);
    res.status(500).json({
      error: '搜索失败',
      code: 'SEARCH_ERROR'
    });
  }
});

/**
 * GET /api/search/advanced
 * 高级搜索（支持多条件）
 */
router.get('/advanced', async (req, res) => {
  try {
    const { 
      q, 
      role, 
      session_id, 
      start_date, 
      end_date,
      has_images,
      page = 1, 
      limit = 20 
    } = req.query;
    
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    // 构建查询条件
    const messageWhere = {};
    const sessionWhere = { 
      user_id: req.userId,
      is_deleted: false
    };
    
    // 关键词搜索
    if (q && q.trim().length >= 2) {
      messageWhere.content = { [Op.like]: `%${q.trim()}%` };
    }
    
    // 角色过滤
    if (role && ['user', 'model', 'system'].includes(role)) {
      messageWhere.role = role;
    }
    
    // 会话过滤
    if (session_id) {
      messageWhere.session_id = parseInt(session_id);
    }
    
    // 日期范围
    if (start_date || end_date) {
      messageWhere.created_at = {};
      if (start_date) {
        messageWhere.created_at[Op.gte] = new Date(start_date);
      }
      if (end_date) {
        messageWhere.created_at[Op.lte] = new Date(end_date + 'T23:59:59');
      }
    }
    
    // 是否包含图片
    if (has_images === 'true') {
      messageWhere.images = { [Op.ne]: null };
    }
    
    // 首先获取用户的会话ID
    const userSessions = await Session.findAll({
      where: sessionWhere,
      attributes: ['id']
    });
    
    const sessionIds = userSessions.map(s => s.id);
    
    if (sessionIds.length === 0) {
      return res.json({
        messages: [],
        pagination: {
          total: 0,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: 0
        }
      });
    }
    
    // 添加会话ID条件
    if (!session_id) {
      messageWhere.session_id = { [Op.in]: sessionIds };
    } else {
      // 验证指定的会话属于当前用户
      if (!sessionIds.includes(parseInt(session_id))) {
        return res.status(403).json({
          error: '无权访问此会话',
          code: 'ACCESS_DENIED'
        });
      }
    }
    
    const { count, rows } = await Message.findAndCountAll({
      where: messageWhere,
      include: [{
        model: Session,
        as: 'session',
        attributes: ['id', 'title', 'model_id']
      }],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset
    });
    
    res.json({
      messages: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / parseInt(limit))
      },
      filters: { q, role, session_id, start_date, end_date, has_images }
    });
    
  } catch (error) {
    console.error('高级搜索错误:', error);
    res.status(500).json({
      error: '搜索失败',
      code: 'SEARCH_ERROR'
    });
  }
});

/**
 * 转义正则特殊字符
 */
function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default router;