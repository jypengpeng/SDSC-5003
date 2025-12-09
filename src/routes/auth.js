/**
 * 用户认证路由
 * Authentication Routes
 */

import { Router } from 'express';
import { User, Statistics } from '../models/index.js';
import { generateToken, authenticateToken } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/auth/register
 * 用户注册
 */
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    
    // 验证必填字段
    if (!username || !email || !password) {
      return res.status(400).json({
        error: '用户名、邮箱和密码都是必填项',
        code: 'MISSING_FIELDS'
      });
    }
    
    // 验证密码长度
    if (password.length < 6) {
      return res.status(400).json({
        error: '密码长度至少6位',
        code: 'PASSWORD_TOO_SHORT'
      });
    }
    
    // 检查用户名是否已存在
    const existingUsername = await User.findOne({ where: { username } });
    if (existingUsername) {
      return res.status(409).json({
        error: '用户名已被使用',
        code: 'USERNAME_EXISTS'
      });
    }
    
    // 检查邮箱是否已存在
    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      return res.status(409).json({
        error: '邮箱已被注册',
        code: 'EMAIL_EXISTS'
      });
    }
    
    // 创建用户
    const user = await User.create({
      username,
      email,
      password_hash: password, // 会在 hook 中自动加密
      role: 'user'
    });
    
    // 更新统计
    try {
      await Statistics.incrementCounter('new_users');
      await Statistics.incrementCounter('total_users');
    } catch (e) {
      console.warn('更新统计失败:', e.message);
    }
    
    // 生成 token
    const tokenData = generateToken(user);
    
    res.status(201).json({
      message: '注册成功',
      user: user.toSafeJSON(),
      ...tokenData
    });
    
  } catch (error) {
    console.error('注册错误:', error);
    
    // Sequelize 验证错误
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({
        error: error.errors.map(e => e.message).join(', '),
        code: 'VALIDATION_ERROR'
      });
    }
    
    res.status(500).json({
      error: '注册过程中发生错误',
      code: 'REGISTER_ERROR'
    });
  }
});

/**
 * POST /api/auth/login
 * 用户登录
 */
router.post('/login', async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const identifier = email || username;
    
    // 验证必填字段
    if (!identifier || !password) {
      return res.status(400).json({
        error: '请提供邮箱/用户名和密码',
        code: 'MISSING_CREDENTIALS'
      });
    }
    
    // 查找用户
    const user = await User.findByCredentials(identifier);
    if (!user) {
      return res.status(401).json({
        error: '用户不存在',
        code: 'USER_NOT_FOUND'
      });
    }
    
    // 验证密码
    const isValidPassword = await user.validatePassword(password);
    if (!isValidPassword) {
      return res.status(401).json({
        error: '密码错误',
        code: 'INVALID_PASSWORD'
      });
    }
    
    // 生成 token
    const tokenData = generateToken(user);
    
    res.json({
      message: '登录成功',
      user: user.toSafeJSON(),
      ...tokenData
    });
    
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({
      error: '登录过程中发生错误',
      code: 'LOGIN_ERROR'
    });
  }
});

/**
 * POST /api/auth/logout
 * 用户登出（前端清除token即可，这里只是返回成功响应）
 */
router.post('/logout', authenticateToken, (req, res) => {
  // JWT 是无状态的，服务端不需要做什么
  // 如果需要实现 token 黑名单，可以在这里添加逻辑
  res.json({
    message: '登出成功'
  });
});

/**
 * GET /api/auth/me
 * 获取当前登录用户信息
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    // 重新从数据库获取最新用户信息
    const user = await User.findByPk(req.userId);
    if (!user) {
      return res.status(404).json({
        error: '用户不存在',
        code: 'USER_NOT_FOUND'
      });
    }
    
    res.json({
      user: user.toSafeJSON()
    });
    
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({
      error: '获取用户信息失败',
      code: 'GET_USER_ERROR'
    });
  }
});

/**
 * PUT /api/auth/profile
 * 更新用户资料
 */
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { username, avatar } = req.body;
    const user = await User.findByPk(req.userId);
    
    if (!user) {
      return res.status(404).json({
        error: '用户不存在',
        code: 'USER_NOT_FOUND'
      });
    }
    
    // 检查用户名是否已被其他用户使用
    if (username && username !== user.username) {
      const existingUser = await User.findOne({ where: { username } });
      if (existingUser) {
        return res.status(409).json({
          error: '用户名已被使用',
          code: 'USERNAME_EXISTS'
        });
      }
      user.username = username;
    }
    
    if (avatar !== undefined) {
      user.avatar = avatar;
    }
    
    await user.save();
    
    res.json({
      message: '资料更新成功',
      user: user.toSafeJSON()
    });
    
  } catch (error) {
    console.error('更新资料错误:', error);
    res.status(500).json({
      error: '更新资料失败',
      code: 'UPDATE_PROFILE_ERROR'
    });
  }
});

/**
 * PUT /api/auth/password
 * 修改密码
 */
router.put('/password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: '请提供当前密码和新密码',
        code: 'MISSING_PASSWORDS'
      });
    }
    
    if (newPassword.length < 6) {
      return res.status(400).json({
        error: '新密码长度至少6位',
        code: 'PASSWORD_TOO_SHORT'
      });
    }
    
    const user = await User.findByPk(req.userId);
    if (!user) {
      return res.status(404).json({
        error: '用户不存在',
        code: 'USER_NOT_FOUND'
      });
    }
    
    // 验证当前密码
    const isValidPassword = await user.validatePassword(currentPassword);
    if (!isValidPassword) {
      return res.status(401).json({
        error: '当前密码错误',
        code: 'INVALID_CURRENT_PASSWORD'
      });
    }
    
    // 更新密码
    user.password_hash = newPassword; // 会在 hook 中自动加密
    await user.save();
    
    res.json({
      message: '密码修改成功'
    });
    
  } catch (error) {
    console.error('修改密码错误:', error);
    res.status(500).json({
      error: '修改密码失败',
      code: 'CHANGE_PASSWORD_ERROR'
    });
  }
});

/**
 * POST /api/auth/refresh
 * 刷新 Token（可选功能）
 */
router.post('/refresh', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.userId);
    if (!user) {
      return res.status(404).json({
        error: '用户不存在',
        code: 'USER_NOT_FOUND'
      });
    }
    
    const tokenData = generateToken(user);
    
    res.json({
      message: 'Token 刷新成功',
      ...tokenData
    });
    
  } catch (error) {
    console.error('刷新 Token 错误:', error);
    res.status(500).json({
      error: '刷新 Token 失败',
      code: 'REFRESH_TOKEN_ERROR'
    });
  }
});

export default router;