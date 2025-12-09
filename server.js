import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { callVertexImagen } from './vertexImagen.js';
import {
  getVertexAIAuth,
  getVertexAccessToken,
  VERTEX_LOCATION,
} from './vertexAuth.js';

// 读取硬编码的 Vertex AI Service Account JSON 文件
const VERTEX_SA_JSON_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ringed-bond-479216-c1-d35a6b7fc885.json');
let HARDCODED_VERTEX_JSON = null;
try {
  const jsonContent = fs.readFileSync(VERTEX_SA_JSON_PATH, 'utf-8');
  HARDCODED_VERTEX_JSON = JSON.parse(jsonContent);
  console.log('✅ 已加载 Vertex AI Service Account JSON:', VERTEX_SA_JSON_PATH);
} catch (e) {
  console.error('❌ 无法加载 Vertex AI Service Account JSON:', e.message);
}

// 强制使用 global 区域
const HARDCODED_VERTEX_LOCATION = 'global';

// 导入数据库和路由
import sequelize, { testConnection } from './src/database/config.js';
import { syncDatabase } from './src/models/index.js';
import apiRoutes from './src/routes/index.js';
import { UPLOAD_CONFIG } from './src/database/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// CORS 配置
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));

// 请求体解析
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 静态托管当前目录，方便直接访问 HTML 文件
app.use(express.static('.'));

// 静态托管上传文件目录
app.use('/api/uploads', express.static(UPLOAD_CONFIG.uploadDir));

// API 路由
app.use('/api', apiRoutes);

// 根路径重定向到登录页面
app.get('/', (req, res) => {
  res.redirect('/login.html');
});

// Vertex Imagen 统一入口（使用硬编码的 Service Account JSON 和 global 区域）
app.post('/api/vertex-imagen', async (req, res) => {
  try {
    const {
      prompt,
      messages,
      modelId,
      sampleCount = 1,
      aspectRatio = '1:1',
    } = req.body || {};

    if (!prompt && (!Array.isArray(messages) || messages.length === 0)) {
      return res.status(400).json({ error: 'prompt 或 messages 至少提供一个' });
    }
    if (!modelId) {
      return res.status(400).json({ error: 'modelId 为必填' });
    }

    // 使用硬编码的 Service Account JSON
    if (!HARDCODED_VERTEX_JSON) {
      return res.status(500).json({
        error: '服务器未正确配置 Vertex AI Service Account JSON 文件',
      });
    }

    const result = await callVertexImagen({
      jsonKey: HARDCODED_VERTEX_JSON,
      modelId,
      prompt,
      messages,
      sampleCount,
      aspectRatio,
      location: HARDCODED_VERTEX_LOCATION, // 强制使用 global 区域
      authMode: 'full',
    });

    return res.json({
      channel: 'vertex',
      images: result.images,
      raw: result.raw,
    });
  } catch (err) {
    console.error('Vertex Imagen error:', err);
    return res
      .status(500)
      .json({ error: err.message || 'Vertex Imagen 服务器内部错误' });
  }
});

// 获取 Vertex 模型列表（使用硬编码的 Service Account JSON 和 global 区域）
app.post('/api/vertex-models', async (req, res) => {
  try {
    // 使用硬编码的 Service Account JSON
    if (!HARDCODED_VERTEX_JSON) {
      return res.status(500).json({
        error: '服务器未正确配置 Vertex AI Service Account JSON 文件',
      });
    }

    const projectId = HARDCODED_VERTEX_JSON.project_id;
    if (!projectId) {
      return res
        .status(500)
        .json({ error: 'Service Account JSON 中缺少 project_id' });
    }

    // 用户要求：直接针对固定模型 gemini-3-pro-image-preview 进行请求
    const fixedModelId = 'gemini-3-pro-image-preview';

    const accessToken = await getVertexAccessToken(HARDCODED_VERTEX_JSON);
    // 强制使用 global 区域
    const loc = HARDCODED_VERTEX_LOCATION;
    const host = 'https://aiplatform.googleapis.com';
    const url = `${host}/v1/projects/${projectId}/locations/${loc}/publishers/google/models/${fixedModelId}`;
    const headers = {
      Authorization: `Bearer ${accessToken}`,
    };

    const resp = await fetch(url, { headers });

    const text = await resp.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch (e) {
      // 返回的不是 JSON，多半是 HTML 错误页或代理页面
      return res.status(resp.status || 500).json({
        error:
          `Vertex 模型列表接口返回了非 JSON 内容（可能是网络/代理返回的 HTML），状态码 ${resp.status}. 响应前 200 字符: ` +
          text.slice(0, 200),
      });
    }

    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data.error?.message || `获取 Vertex 模型列表失败: ${resp.status}`,
      });
    }

    // 这里我们是访问单个模型，因此包装成数组返回给前端
    return res.json({
      models: data.models || [data],
    });
  } catch (err) {
    console.error('Vertex models error:', err);
    return res
      .status(500)
      .json({ error: err.message || '获取 Vertex 模型列表时服务器内部错误' });
  }
});

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({
    error: err.message || '服务器内部错误',
    code: 'SERVER_ERROR'
  });
});

// 404 处理
app.use((req, res) => {
  res.status(404).json({
    error: '接口不存在',
    code: 'NOT_FOUND'
  });
});

// 启动服务器
async function startServer() {
  try {
    // 测试数据库连接
    console.log('🔌 正在连接数据库...');
    const connected = await testConnection();
    
    if (!connected) {
      console.error('❌ 数据库连接失败，请检查配置');
      console.log('💡 提示: 运行 npm run db:init 初始化数据库');
      process.exit(1);
    }
    
    // 同步数据库表结构（不强制重建）
    console.log('📊 同步数据库表结构...');
    await syncDatabase(false);
    
    // 启动 HTTP 服务器
    app.listen(PORT, () => {
      console.log('');
      console.log('═══════════════════════════════════════════════════════');
      console.log('   🚀 AI 图像生成平台已启动');
      console.log('═══════════════════════════════════════════════════════');
      console.log(`   📍 地址: http://localhost:${PORT}`);
      console.log(`   📍 前端: http://localhost:${PORT}/image_gen.html`);
      console.log(`   📍 API:  http://localhost:${PORT}/api`);
      console.log('───────────────────────────────────────────────────────');
      console.log('   📝 API 文档:');
      console.log('      - POST /api/auth/register  用户注册');
      console.log('      - POST /api/auth/login     用户登录');
      console.log('      - GET  /api/sessions       获取会话列表');
      console.log('      - GET  /api/search?q=xxx   搜索消息');
      console.log('      - GET  /api/stats          统计数据');
      console.log('═══════════════════════════════════════════════════════');
      console.log('');
    });
    
  } catch (error) {
    console.error('❌ 服务器启动失败:', error);
    process.exit(1);
  }
}

// 优雅关闭
process.on('SIGINT', async () => {
  console.log('\n👋 正在关闭服务器...');
  try {
    await sequelize.close();
    console.log('✅ 数据库连接已关闭');
  } catch (e) {
    console.error('关闭数据库连接时出错:', e);
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n👋 收到终止信号，正在关闭...');
  try {
    await sequelize.close();
  } catch (e) {
    // ignore
  }
  process.exit(0);
});

// 启动
startServer();

