/**
 * 数据库初始化脚本
 * 运行: npm run db:init
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sequelize, { testConnection } from './config.js';
import { syncDatabase } from '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function initDatabase() {
  console.log('🚀 开始初始化数据库...\n');
  
  // 1. 确保 data 目录存在
  const dataDir = path.join(__dirname, '../../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
    console.log('📁 创建 data 目录');
  }
  
  // 2. 确保 uploads 目录存在
  const uploadsDir = path.join(__dirname, '../../uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log('📁 创建 uploads 目录');
  }
  
  // 3. 测试数据库连接
  console.log('\n📡 测试数据库连接...');
  const connected = await testConnection();
  if (!connected) {
    console.error('❌ 数据库连接失败，请检查配置');
    process.exit(1);
  }
  
  // 4. 同步数据库表结构
  console.log('\n📊 同步数据库表结构...');
  const synced = await syncDatabase(false); // false = 不强制重建
  if (!synced) {
    console.error('❌ 数据库表同步失败');
    process.exit(1);
  }
  
  console.log('\n✅ 数据库初始化完成！');
  console.log('   - 数据库位置: data/database.sqlite');
  console.log('   - 上传目录: uploads/');
  console.log('\n💡 提示: 运行 npm run db:seed 可以添加测试数据\n');
  
  await sequelize.close();
  process.exit(0);
}

// 运行初始化
initDatabase().catch(err => {
  console.error('初始化失败:', err);
  process.exit(1);
});