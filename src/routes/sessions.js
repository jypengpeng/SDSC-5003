/**
 * 会话管理路由
 * Session Management Routes
 */

import { Router } from 'express';
import { Session, Message, Statistics } from '../models/index.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// 所有会话路由都需要认证
router.use(authenticateToken);

/**
 * GET /api/sessions
 * 获取当前用户的会话列表
 */
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    
    const result = await Session.getByUser(req.userId, {
      page: parseInt(page),
      limit: parseInt(limit)
    });
    
    res.json(result);
    
  } catch (error) {
    console.error('获取会话列表错误:', error);
    res.status(500).json({
      error: '获取会话列表失败',
      code: 'GET_SESSIONS_ERROR'
    });
  }
});

/**
 * POST /api/sessions
 * 创建新会话
 */
router.post('/', async (req, res) => {
  try {
    const { title, model_id, system_instruction, config } = req.body;
    
    const session = await Session.create({
      user_id: req.userId,
      title: title || '新对话',
      model_id: model_id || 'gemini-2.0-flash-thinking-exp-01-21',
      system_instruction,
      config
    });
    
    // 更新统计
    try {
      await Statistics.incrementCounter('new_sessions');
      await Statistics.incrementCounter('total_sessions');
    } catch (e) {
      console.warn('更新统计失败:', e.message);
    }
    
    res.status(201).json({
      message: '会话创建成功',
      session
    });
    
  } catch (error) {
    console.error('创建会话错误:', error);
    res.status(500).json({
      error: '创建会话失败',
      code: 'CREATE_SESSION_ERROR'
    });
  }
});

/**
 * GET /api/sessions/:id
 * 获取会话详情（包含消息）
 */
router.get('/:id', async (req, res) => {
  try {
    const session = await Session.findOne({
      where: {
        id: req.params.id,
        user_id: req.userId
      }
    });
    
    if (!session) {
      return res.status(404).json({
        error: '会话不存在',
        code: 'SESSION_NOT_FOUND'
      });
    }
    
    // 获取会话的消息
    const { page = 1, limit = 100 } = req.query;
    const messagesResult = await Message.getBySession(session.id, {
      page: parseInt(page),
      limit: parseInt(limit)
    });
    
    res.json({
      session,
      messages: messagesResult.messages,
      pagination: messagesResult.pagination
    });
    
  } catch (error) {
    console.error('获取会话详情错误:', error);
    res.status(500).json({
      error: '获取会话详情失败',
      code: 'GET_SESSION_ERROR'
    });
  }
});

/**
 * PUT /api/sessions/:id
 * 更新会话信息
 */
router.put('/:id', async (req, res) => {
  try {
    const session = await Session.findOne({
      where: {
        id: req.params.id,
        user_id: req.userId
      }
    });
    
    if (!session) {
      return res.status(404).json({
        error: '会话不存在',
        code: 'SESSION_NOT_FOUND'
      });
    }
    
    const { title, model_id, system_instruction, config } = req.body;
    
    if (title !== undefined) session.title = title;
    if (model_id !== undefined) session.model_id = model_id;
    if (system_instruction !== undefined) session.system_instruction = system_instruction;
    if (config !== undefined) session.config = config;
    
    await session.save();
    
    res.json({
      message: '会话更新成功',
      session
    });
    
  } catch (error) {
    console.error('更新会话错误:', error);
    res.status(500).json({
      error: '更新会话失败',
      code: 'UPDATE_SESSION_ERROR'
    });
  }
});

/**
 * DELETE /api/sessions/:id
 * 删除会话（软删除）
 */
router.delete('/:id', async (req, res) => {
  try {
    const session = await Session.findOne({
      where: {
        id: req.params.id,
        user_id: req.userId
      }
    });
    
    if (!session) {
      return res.status(404).json({
        error: '会话不存在',
        code: 'SESSION_NOT_FOUND'
      });
    }
    
    // 软删除
    await session.softDelete();
    
    res.json({
      message: '会话删除成功'
    });
    
  } catch (error) {
    console.error('删除会话错误:', error);
    res.status(500).json({
      error: '删除会话失败',
      code: 'DELETE_SESSION_ERROR'
    });
  }
});

/**
 * GET /api/sessions/:id/messages
 * 获取会话的所有消息
 */
router.get('/:id/messages', async (req, res) => {
  try {
    // 验证会话所有权
    const session = await Session.findOne({
      where: {
        id: req.params.id,
        user_id: req.userId
      }
    });
    
    if (!session) {
      return res.status(404).json({
        error: '会话不存在',
        code: 'SESSION_NOT_FOUND'
      });
    }
    
    const { page = 1, limit = 100 } = req.query;
    const result = await Message.getBySession(session.id, {
      page: parseInt(page),
      limit: parseInt(limit)
    });
    
    res.json(result);
    
  } catch (error) {
    console.error('获取消息错误:', error);
    res.status(500).json({
      error: '获取消息失败',
      code: 'GET_MESSAGES_ERROR'
    });
  }
});

/**
 * POST /api/sessions/:id/messages
 * 添加消息到会话（用户消息）
 * 注意：AI响应由前端调用原有的 /api/vertex-imagen 等接口获取后，再调用此接口保存
 */
router.post('/:id/messages', async (req, res) => {
  try {
    // 验证会话所有权
    const session = await Session.findOne({
      where: {
        id: req.params.id,
        user_id: req.userId
      }
    });
    
    if (!session) {
      return res.status(404).json({
        error: '会话不存在',
        code: 'SESSION_NOT_FOUND'
      });
    }
    
    const { role, content, images, metadata, tokens_used } = req.body;
    
    if (!role || !['user', 'model', 'system'].includes(role)) {
      return res.status(400).json({
        error: '无效的消息角色',
        code: 'INVALID_ROLE'
      });
    }
    
    // 创建消息
    const message = await Message.create({
      session_id: session.id,
      role,
      content,
      images: images || [],
      metadata,
      tokens_used
    });
    
    // 如果是第一条用户消息且会话标题是默认值，自动更新标题
    if (role === 'user' && session.title === '新对话' && content) {
      session.title = content.substring(0, 50) + (content.length > 50 ? '...' : '');
      await session.save();
    }
    
    // 更新会话的 updated_at
    await session.changed('updated_at', true);
    await session.save();
    
    // 更新统计
    try {
      await Statistics.incrementCounter('new_messages');
      await Statistics.incrementCounter('total_messages');
      if (images && images.length > 0) {
        await Statistics.incrementCounter('new_images', images.length);
        await Statistics.incrementCounter('total_images', images.length);
      }
    } catch (e) {
      console.warn('更新统计失败:', e.message);
    }
    
    res.status(201).json({
      message: '消息保存成功',
      data: message
    });
    
  } catch (error) {
    console.error('保存消息错误:', error);
    res.status(500).json({
      error: '保存消息失败',
      code: 'SAVE_MESSAGE_ERROR'
    });
  }
});

/**
 * POST /api/sessions/:id/messages/batch
 * 批量添加消息（用于保存完整对话）
 */
router.post('/:id/messages/batch', async (req, res) => {
  try {
    // 验证会话所有权
    const session = await Session.findOne({
      where: {
        id: req.params.id,
        user_id: req.userId
      }
    });
    
    if (!session) {
      return res.status(404).json({
        error: '会话不存在',
        code: 'SESSION_NOT_FOUND'
      });
    }
    
    const { messages } = req.body;
    
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: '请提供消息数组',
        code: 'INVALID_MESSAGES'
      });
    }
    
    // 批量创建消息
    const createdMessages = await Message.bulkCreate(
      messages.map(msg => ({
        session_id: session.id,
        role: msg.role,
        content: msg.content,
        images: msg.images || [],
        metadata: msg.metadata,
        tokens_used: msg.tokens_used
      }))
    );
    
    // 更新会话标题（如果是默认标题）
    if (session.title === '新对话') {
      const firstUserMsg = messages.find(m => m.role === 'user' && m.content);
      if (firstUserMsg) {
        session.title = firstUserMsg.content.substring(0, 50) + 
          (firstUserMsg.content.length > 50 ? '...' : '');
        await session.save();
      }
    }
    
    // 更新统计
    try {
      await Statistics.incrementCounter('new_messages', messages.length);
      await Statistics.incrementCounter('total_messages', messages.length);
      
      const imageCount = messages.reduce((sum, msg) => 
        sum + (msg.images?.length || 0), 0);
      if (imageCount > 0) {
        await Statistics.incrementCounter('new_images', imageCount);
        await Statistics.incrementCounter('total_images', imageCount);
      }
    } catch (e) {
      console.warn('更新统计失败:', e.message);
    }
    
    res.status(201).json({
      message: '消息批量保存成功',
      count: createdMessages.length
    });
    
  } catch (error) {
    console.error('批量保存消息错误:', error);
    res.status(500).json({
      error: '批量保存消息失败',
      code: 'BATCH_SAVE_ERROR'
    });
  }
});

export default router;