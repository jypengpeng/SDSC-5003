/**
 * 文件上传路由
 * File Upload Routes
 */

import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { Attachment, Statistics } from '../models/index.js';
import { authenticateToken } from '../middleware/auth.js';
import { UPLOAD_CONFIG } from '../database/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// 确保上传目录存在
const uploadsDir = UPLOAD_CONFIG.uploadDir;
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 配置 multer 存储
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // 按日期创建子目录
    const dateDir = new Date().toISOString().split('T')[0].replace(/-/g, '/');
    const targetDir = path.join(uploadsDir, dateDir);
    
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    
    cb(null, targetDir);
  },
  filename: (req, file, cb) => {
    // 生成唯一文件名
    const ext = path.extname(file.originalname);
    const uniqueName = `${uuidv4()}${ext}`;
    cb(null, uniqueName);
  }
});

// 文件过滤器
const fileFilter = (req, file, cb) => {
  if (UPLOAD_CONFIG.allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`不支持的文件类型: ${file.mimetype}`), false);
  }
};

// multer 实例
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: UPLOAD_CONFIG.maxSize
  }
});

/**
 * POST /api/upload
 * 上传单个文件
 */
router.post('/', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: '请选择要上传的文件',
        code: 'NO_FILE'
      });
    }
    
    const file = req.file;
    
    // 计算相对路径
    const relativePath = path.relative(uploadsDir, file.path).replace(/\\/g, '/');
    
    // 保存到数据库
    const attachment = await Attachment.create({
      user_id: req.userId,
      message_id: req.body.message_id || null,
      filename: file.originalname,
      filepath: relativePath,
      mimetype: file.mimetype,
      size: file.size
    });
    
    // 更新统计
    try {
      await Statistics.incrementCounter('new_images');
      await Statistics.incrementCounter('total_images');
    } catch (e) {
      console.warn('更新统计失败:', e.message);
    }
    
    res.status(201).json({
      message: '文件上传成功',
      attachment: {
        id: attachment.id,
        filename: attachment.filename,
        url: `/api/uploads/${relativePath}`,
        mimetype: attachment.mimetype,
        size: attachment.size
      }
    });
    
  } catch (error) {
    console.error('文件上传错误:', error);
    res.status(500).json({
      error: error.message || '文件上传失败',
      code: 'UPLOAD_ERROR'
    });
  }
});

/**
 * POST /api/upload/multiple
 * 上传多个文件
 */
router.post('/multiple', authenticateToken, upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: '请选择要上传的文件',
        code: 'NO_FILES'
      });
    }
    
    const attachments = [];
    
    for (const file of req.files) {
      const relativePath = path.relative(uploadsDir, file.path).replace(/\\/g, '/');
      
      const attachment = await Attachment.create({
        user_id: req.userId,
        message_id: req.body.message_id || null,
        filename: file.originalname,
        filepath: relativePath,
        mimetype: file.mimetype,
        size: file.size
      });
      
      attachments.push({
        id: attachment.id,
        filename: attachment.filename,
        url: `/api/uploads/${relativePath}`,
        mimetype: attachment.mimetype,
        size: attachment.size
      });
    }
    
    // 更新统计
    try {
      await Statistics.incrementCounter('new_images', attachments.length);
      await Statistics.incrementCounter('total_images', attachments.length);
    } catch (e) {
      console.warn('更新统计失败:', e.message);
    }
    
    res.status(201).json({
      message: `成功上传 ${attachments.length} 个文件`,
      attachments
    });
    
  } catch (error) {
    console.error('多文件上传错误:', error);
    res.status(500).json({
      error: error.message || '文件上传失败',
      code: 'UPLOAD_ERROR'
    });
  }
});

/**
 * POST /api/upload/base64
 * 上传 Base64 编码的图片（兼容前端现有逻辑）
 */
router.post('/base64', authenticateToken, async (req, res) => {
  try {
    const { data, filename, mimetype } = req.body;
    
    if (!data) {
      return res.status(400).json({
        error: '请提供 Base64 图片数据',
        code: 'NO_DATA'
      });
    }
    
    // 解析 Base64 数据
    let base64Data = data;
    let detectedMime = mimetype || 'image/png';
    
    // 如果是 data URL 格式，提取 MIME 类型和数据
    if (data.startsWith('data:')) {
      const matches = data.match(/^data:([^;]+);base64,(.+)$/);
      if (matches) {
        detectedMime = matches[1];
        base64Data = matches[2];
      }
    }
    
    // 验证 MIME 类型
    if (!UPLOAD_CONFIG.allowedTypes.includes(detectedMime)) {
      return res.status(400).json({
        error: `不支持的文件类型: ${detectedMime}`,
        code: 'INVALID_TYPE'
      });
    }
    
    // 生成文件名和路径
    const ext = detectedMime.split('/')[1] || 'png';
    const uniqueName = `${uuidv4()}.${ext}`;
    const dateDir = new Date().toISOString().split('T')[0].replace(/-/g, '/');
    const targetDir = path.join(uploadsDir, dateDir);
    
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    
    const filepath = path.join(targetDir, uniqueName);
    const relativePath = path.join(dateDir, uniqueName).replace(/\\/g, '/');
    
    // 写入文件
    const buffer = Buffer.from(base64Data, 'base64');
    
    // 检查文件大小
    if (buffer.length > UPLOAD_CONFIG.maxSize) {
      return res.status(400).json({
        error: '文件大小超出限制',
        code: 'FILE_TOO_LARGE'
      });
    }
    
    fs.writeFileSync(filepath, buffer);
    
    // 保存到数据库
    const attachment = await Attachment.create({
      user_id: req.userId,
      message_id: req.body.message_id || null,
      filename: filename || uniqueName,
      filepath: relativePath,
      mimetype: detectedMime,
      size: buffer.length
    });
    
    // 更新统计
    try {
      await Statistics.incrementCounter('new_images');
      await Statistics.incrementCounter('total_images');
    } catch (e) {
      console.warn('更新统计失败:', e.message);
    }
    
    res.status(201).json({
      message: '图片保存成功',
      attachment: {
        id: attachment.id,
        filename: attachment.filename,
        url: `/api/uploads/${relativePath}`,
        mimetype: attachment.mimetype,
        size: attachment.size
      }
    });
    
  } catch (error) {
    console.error('Base64 上传错误:', error);
    res.status(500).json({
      error: error.message || '图片保存失败',
      code: 'UPLOAD_ERROR'
    });
  }
});

/**
 * GET /api/upload/list
 * 获取用户上传的文件列表
 */
router.get('/list', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    
    const result = await Attachment.getByUser(req.userId, {
      page: parseInt(page),
      limit: parseInt(limit)
    });
    
    // 添加完整 URL
    result.attachments = result.attachments.map(att => ({
      ...att.get(),
      url: `/api/uploads/${att.filepath}`
    }));
    
    res.json(result);
    
  } catch (error) {
    console.error('获取文件列表错误:', error);
    res.status(500).json({
      error: '获取文件列表失败',
      code: 'LIST_ERROR'
    });
  }
});

/**
 * DELETE /api/upload/:id
 * 删除文件
 */
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const attachment = await Attachment.findOne({
      where: {
        id: req.params.id,
        user_id: req.userId
      }
    });
    
    if (!attachment) {
      return res.status(404).json({
        error: '文件不存在',
        code: 'FILE_NOT_FOUND'
      });
    }
    
    // 删除物理文件
    const filepath = path.join(uploadsDir, attachment.filepath);
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
    }
    
    // 删除数据库记录
    await attachment.destroy();
    
    res.json({
      message: '文件删除成功'
    });
    
  } catch (error) {
    console.error('删除文件错误:', error);
    res.status(500).json({
      error: '删除文件失败',
      code: 'DELETE_ERROR'
    });
  }
});

/**
 * GET /api/upload/storage
 * 获取存储使用情况
 */
router.get('/storage', authenticateToken, async (req, res) => {
  try {
    const usage = await Attachment.getStorageUsage(req.userId);
    
    res.json({
      usage
    });
    
  } catch (error) {
    console.error('获取存储使用情况错误:', error);
    res.status(500).json({
      error: '获取存储使用情况失败',
      code: 'STORAGE_ERROR'
    });
  }
});

// 错误处理中间件（处理 multer 错误）
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: '文件大小超出限制（最大10MB）',
        code: 'FILE_TOO_LARGE'
      });
    }
    return res.status(400).json({
      error: error.message,
      code: error.code
    });
  }
  next(error);
});

export default router;