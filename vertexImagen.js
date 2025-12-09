import {
  getVertexAIAuth,
  buildVertexMediaConfig,
} from './vertexAuth.js';

/**
 * 调用 Vertex Imagen 模型
 * @param {object} params
 * @param {object|string} params.jsonKey - Service Account JSON（full 模式）
 * @param {string} params.modelId - Vertex Imagen 模型 ID
 * @param {string} params.prompt - 文本提示词（可选，若未提供则使用 messages）
 * @param {Array}  params.messages - 完整对话消息（role + parts），直接作为 contents 使用
 * @param {number} [params.sampleCount=1]
 * @param {string} [params.aspectRatio='1:1']
 * @param {string} [params.location]
 * @param {'express'|'full'|'proxy'} [params.authMode='full'] - 鉴权模式，默认 full（Service Account）
 * @param {string} [params.reverseProxy] - 反向代理地址（proxy 模式）
 * @param {string} [params.proxyPassword] - 反向代理密钥（proxy 模式）
 * @param {string} [params.apiKey] - Vertex API Key（express 模式）
 */
export async function callVertexImagen({
  jsonKey,
  modelId,
  prompt,
  messages,
  sampleCount = 1,
  aspectRatio = '1:1',
  location,
  authMode = 'full',
  reverseProxy,
  proxyPassword,
  apiKey,
}) {
  if (!prompt && (!Array.isArray(messages) || messages.length === 0)) {
    throw new Error('prompt 或 messages 至少提供一个');
  }
  // 用户要求：强制使用固定模型进行图片生成，忽略前端传入的 modelId
  const fixedModelId = 'gemini-3-pro-image-preview';

  const parsed =
    typeof jsonKey === 'string' ? JSON.parse(jsonKey) : jsonKey || {};

  const projectId = parsed.project_id;
  if (authMode === 'full' && !projectId) {
    throw new Error('Service Account JSON 中缺少 project_id');
  }

  // 1. 鉴权：根据模式拿到 authHeader / authType
  const { authHeader, authType } = await getVertexAIAuth({
    authMode,
    reverseProxy,
    proxyPassword,
    apiKey,
    serviceAccountJson: parsed,
  });

  // 2. URL 生成：统一通过 Vertex 媒体配置构建，按照用户提供的 generateContent 形式
  const { url, headers } = buildVertexMediaConfig({
    modelId: fixedModelId,
    projectId,
    region: location,
    endpoint: 'generateContent',
    authType,
    authHeader,
    reverseProxy,
  });

  // 3. 请求体构造：Gemini generateContent 格式（文生图）
  // - 若前端传入完整 messages，则直接作为 contents 转发（包含历史消息与图片）
  // - 否则退化为单轮 user 文本提示
  let contents;
  if (Array.isArray(messages) && messages.length > 0) {
    contents = messages;
  } else {
    contents = [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ];
  }

  const payload = { contents };

  // 4. 响应处理：解析 candidates[0].content.parts[*].inline_data -> Base64 图片
  console.log('[VertexImagen] 请求 URL:', url);
  console.log('[VertexImagen] 请求 Payload:', JSON.stringify(payload, null, 2));

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      ...headers,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  // 无论成功与否，都把 Vertex 原始返回打印出来，方便调试
  console.log('[VertexImagen] 原始响应:', JSON.stringify(data, null, 2));

  if (!res.ok) {
    throw new Error(data.error?.message || `Vertex AI 请求失败: ${res.status}`);
  }

  const images = [];
  const candidates = data.candidates || [];
  for (const c of candidates) {
    const parts = (c.content && c.content.parts) || [];
    for (const part of parts) {
      // 兼容两种字段命名：inlineData（Vertex/Gemini 官方）和 inline_data（内部结构）
      const inline =
        part.inline_data || part.inlineData || part.fileData || part.file_data;
      if (inline && inline.data) {
        const mime =
          inline.mime_type || inline.mimeType || 'image/png';
        images.push(`data:${mime};base64,${inline.data}`);
      }
    }
  }

  return {
    images,
    raw: data,
  };
}


