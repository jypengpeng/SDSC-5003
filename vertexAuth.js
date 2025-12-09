import { GoogleAuth } from 'google-auth-library';

// ================================
// 1. 区域 & 常量
// ================================

// 默认区域：强制使用 global（不再从环境变量读取）
export const VERTEX_LOCATION = 'global';

// Google Cloud 统一 Scope
const CLOUD_PLATFORM_SCOPE = 'https://www.googleapis.com/auth/cloud-platform';

// ================================
// 2. 鉴权助手：express / full / proxy
// ================================

/**
 * Vertex AI 鉴权助手（复刻原项目的 getVertexAIAuth 思路）
 *
 * - express：使用 API Key（x-goog-api-key 或 URL ?key=）
 * - full：使用 Service Account JSON 换取 Access Token，走 Authorization: Bearer
 * - proxy：将 proxyPassword 当作 Bearer 令牌，发给你的自建网关
 *
 * @param {object} options
 * @param {'express'|'full'|'proxy'} [options.authMode='full']
 * @param {string} [options.reverseProxy]          反向代理地址（proxy 模式）
 * @param {string} [options.proxyPassword]        反向代理密钥（proxy 模式）
 * @param {string} [options.apiKey]               Vertex API Key（express 模式）
 * @param {object|string} [options.serviceAccountJson] Service Account JSON（full 模式）
 * @returns {Promise<{ authHeader: string, authType: 'express'|'full'|'proxy' }>}
 */
export async function getVertexAIAuth({
  authMode = 'full',
  reverseProxy,
  proxyPassword,
  apiKey,
  serviceAccountJson,
} = {}) {
  // 优先：如果传了 reverseProxy + proxyPassword，则认为是 proxy 模式
  if (reverseProxy && proxyPassword) {
    return {
      authHeader: `Bearer ${proxyPassword}`,
      authType: 'proxy',
    };
  }

  if (authMode === 'express') {
    const key = apiKey || process.env.VERTEX_API_KEY;
    if (!key) {
      throw new Error(
        'Vertex express 模式需要 API Key（请传入 options.apiKey 或设置环境变量 VERTEX_API_KEY）',
      );
    }
    return {
      authHeader: `Bearer ${key}`,
      authType: 'express',
    };
  }

  if (authMode === 'full') {
    const json =
      serviceAccountJson || process.env.VERTEX_SERVICE_ACCOUNT_JSON || null;

    if (!json) {
      throw new Error(
        'Vertex full 模式需要 Service Account JSON（请传入 options.serviceAccountJson 或设置环境变量 VERTEX_SERVICE_ACCOUNT_JSON）',
      );
    }

    const accessToken = await getVertexAccessToken(json);
    return {
      authHeader: `Bearer ${accessToken}`,
      authType: 'full',
    };
  }

  throw new Error(`不支持的 Vertex 鉴权模式: ${authMode}`);
}

/**
 * 从 Service Account JSON 中获取 Vertex AI 访问用的 Access Token
 * （供 full 模式内部调用，也可在其它场景单独使用）
 *
 * @param {object|string} jsonKey - Service Account JSON（对象或 JSON 字符串）
 * @returns {Promise<string>} accessToken
 */
export async function getVertexAccessToken(jsonKey) {
  const credentials =
    typeof jsonKey === 'string' ? JSON.parse(jsonKey) : jsonKey;

  const auth = new GoogleAuth({
    credentials,
    scopes: [CLOUD_PLATFORM_SCOPE],
  });

  const client = await auth.getClient();
  const tokenResponse = await client.getAccessToken();

  if (!tokenResponse || !tokenResponse.token) {
    throw new Error('获取 Vertex AI Access Token 失败');
  }

  return tokenResponse.token;
}

// ================================
// 3. URL 生成：媒体（Imagen 等）
// ================================

/**
 * 构建 Vertex 媒体类模型 REST Endpoint（图像 / 视频 / TTS）
 * 对标原项目的 getGoogleApiConfig 中 Vertex 部分，只保留 Vertex 相关逻辑。
 *
 * @param {object} params
 * @param {string} params.modelId               模型 ID，如 imagen-3.0-generate-002
 * @param {string} [params.projectId]           GCP 项目 ID（推荐传入）
 * @param {string} [params.region]              区域，默认使用 VERTEX_LOCATION
 * @param {'predict'|'predictLongRunning'} [params.endpoint='predict']
 * @param {'express'|'full'|'proxy'} params.authType
 * @param {string} params.authHeader            `Bearer xxx`
 * @param {string} [params.reverseProxy]        proxy 模式下的网关地址
 * @returns {{ url: string, headers: Record<string,string>, baseUrl: string }}
 */
export function buildVertexMediaConfig({
  modelId,
  projectId,
  region,
  endpoint = 'predict',
  authType,
  authHeader,
  reverseProxy,
}) {
  const loc = region || VERTEX_LOCATION;
  const headers = {
    'Content-Type': 'application/json',
  };

  let baseUrl;
  let url;

  if (authType === 'proxy') {
    const apiUrl = (reverseProxy || '').replace(/\/$/, '');
    baseUrl = `${apiUrl}/v1`;
    url = `${baseUrl}/publishers/google/models/${modelId}:${endpoint}`;
    headers.Authorization = authHeader;
  } else if (authType === 'express') {
    const keyParam = authHeader.replace('Bearer ', '');
    // 显式带上 :443 端口，统一为：
    // https://aiplatform.googleapis.com:443/v1
    // https://{region}-aiplatform.googleapis.com:443/v1
    baseUrl =
      loc === 'global'
        ? 'https://aiplatform.googleapis.com:443/v1'
        : `https://${loc}-aiplatform.googleapis.com:443/v1`;

    if (projectId) {
      url = `${baseUrl}/projects/${projectId}/locations/${loc}/publishers/google/models/${modelId}:${endpoint}`;
    } else {
      // 无 projectId 时，退化为 publishers-only 形式
      url = `${baseUrl}/publishers/google/models/${modelId}:${endpoint}`;
    }
    headers['x-goog-api-key'] = keyParam;
  } else {
    // full 模式：Authorization 头 + projectId 必填
    if (!projectId) {
      throw new Error(
        'Vertex full 模式需要提供 projectId（通常来源于 Service Account JSON 的 project_id 字段）',
      );
    }

    baseUrl =
      loc === 'global'
        ? 'https://aiplatform.googleapis.com:443/v1'
        : `https://${loc}-aiplatform.googleapis.com:443/v1`;
    url = `${baseUrl}/projects/${projectId}/locations/${loc}/publishers/google/models/${modelId}:${endpoint}`;
    headers.Authorization = authHeader;
  }

  return { url, headers, baseUrl };
}

/**
 * 为了兼容旧代码，保留原有的 buildVertexEndpoint：内部委托给新的构造函数。
 *
 * @param {object} params
 * @param {string} params.projectId
 * @param {string} params.modelId
 * @param {string} [params.location]
 */
export function buildVertexEndpoint({ projectId, modelId, location }) {
  const { url } = buildVertexMediaConfig({
    modelId,
    projectId,
    region: location,
    endpoint: 'predict',
    authType: 'full',
    // 旧代码会单独设置 Authorization，这里只负责 URL
    authHeader: 'Bearer placeholder',
  });
  return url;
}

