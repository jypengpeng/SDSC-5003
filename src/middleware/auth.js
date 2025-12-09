/**
 * JWT 认证中间件
 * Authentication Middleware
 */

import jwt from 'jsonwebtoken';
import { JWT_CONFIG } from '../database/config.js';
import { User } from '../models/index.js';

/**
 * 验证 JWT Token 的中间件
 * 从请求头中获取 Authorization: Bearer <token>
 */
export const authenticateToken = async (req, res, next) => {
  try {
    // 获取 Authorization 头
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
    
    if (!token) {
      return res.status(401).json({
        error: '未提供认证令牌',
        code: 'NO_TOKEN'
      });
    }
    
    // 验证 token
    const decoded = jwt.verify(token, JWT_CONFIG.secret);
    
    // 查找用户
    const user = await User.findByPk(decoded.userId);
    if (!user) {
      return res.status(401).json({
        error: '用户不存在',
        code: 'USER_NOT_FOUND'
      });
    }
    
    // 将用户信息附加到请求对象
    req.user = user;
    req.userId = user.id;
    
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: '令牌已过期，请重新登录',
        code: 'TOKEN_EXPIRED'
      });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: '无效的令牌',
        code: 'INVALID_TOKEN'
      });
    }
    console.error('认证中间件错误:', error);
    return res.status(500).json({
      error: '认证过程中发生错误',
      code: 'AUTH_ERROR'
    });
  }
};

/**
 * 可选认证中间件
 * 如果提供了token则验证，否则继续（用于部分需要可选认证的接口）
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      req.user = null;
      req.userId = null;
      return next();
    }
    
    const decoded = jwt.verify(token, JWT_CONFIG.secret);
    const user = await User.findByPk(decoded.userId);
    
    req.user = user || null;
    req.userId = user ? user.id : null;
    
    next();
  } catch (error) {
    // 即使 token 无效也继续，只是不设置用户
    req.user = null;
    req.userId = null;
    next();
  }
};

/**
 * 管理员权限检查中间件
 * 必须在 authenticateToken 之后使用
 */
export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: '需要认证',
      code: 'AUTH_REQUIRED'
    });
  }
  
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: '需要管理员权限',
      code: 'ADMIN_REQUIRED'
    });
  }
  
  next();
};

/**
 * 生成 JWT Token
 * @param {Object} user - 用户对象
 * @returns {Object} - 包含 accessToken 和过期时间
 */
export const generateToken = (user) => {
  const payload = {
    userId: user.id,
    username: user.username,
    email: user.email,
    role: user.role
  };
  
  const accessToken = jwt.sign(payload, JWT_CONFIG.secret, {
    expiresIn: JWT_CONFIG.expiresIn
  });
  
  // 计算过期时间
  const decoded = jwt.decode(accessToken);
  const expiresAt = new Date(decoded.exp * 1000).toISOString();
  
  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: JWT_CONFIG.expiresIn,
    expiresAt
  };
};

/**
 * 验证Token并返回用户信息（不作为中间件使用）
 * @param {string} token - JWT token
 * @returns {Object|null} - 用户信息或null
 */
export const verifyToken = async (token) => {
  try {
    const decoded = jwt.verify(token, JWT_CONFIG.secret);
    const user = await User.findByPk(decoded.userId);
    return user ? user.toSafeJSON() : null;
  } catch (error) {
    return null;
  }
};

export default {
  authenticateToken,
  optionalAuth,
  requireAdmin,
  generateToken,
  verifyToken
};