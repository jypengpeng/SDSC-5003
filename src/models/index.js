/**
 * 模型索引文件
 * 设置模型关联关系并统一导出
 */

import sequelize from '../database/config.js';
import User from './User.js';
import Session from './Session.js';
import Message from './Message.js';
import Attachment from './Attachment.js';
import Statistics from './Statistics.js';

// =====================
// 设置模型关联关系
// =====================

// User 与 Session 的关系（一对多）
User.hasMany(Session, {
  foreignKey: 'user_id',
  as: 'sessions',
  onDelete: 'CASCADE'
});
Session.belongsTo(User, {
  foreignKey: 'user_id',
  as: 'user'
});

// Session 与 Message 的关系（一对多）
Session.hasMany(Message, {
  foreignKey: 'session_id',
  as: 'messages',
  onDelete: 'CASCADE'
});
Message.belongsTo(Session, {
  foreignKey: 'session_id',
  as: 'session'
});

// User 与 Attachment 的关系（一对多）
User.hasMany(Attachment, {
  foreignKey: 'user_id',
  as: 'attachments',
  onDelete: 'CASCADE'
});
Attachment.belongsTo(User, {
  foreignKey: 'user_id',
  as: 'user'
});

// Message 与 Attachment 的关系（一对多）
Message.hasMany(Attachment, {
  foreignKey: 'message_id',
  as: 'attachments',
  onDelete: 'SET NULL'
});
Attachment.belongsTo(Message, {
  foreignKey: 'message_id',
  as: 'message'
});

// =====================
// 同步数据库
// =====================

/**
 * 同步所有模型到数据库
 * @param {boolean} force - 是否强制重建表（会删除现有数据）
 */
export async function syncDatabase(force = false) {
  try {
    await sequelize.sync({ force });
    console.log('✅ 数据库表同步成功');
    return true;
  } catch (error) {
    console.error('❌ 数据库表同步失败:', error);
    return false;
  }
}

// 导出所有模型和sequelize实例
export {
  sequelize,
  User,
  Session,
  Message,
  Attachment,
  Statistics
};

export default {
  sequelize,
  User,
  Session,
  Message,
  Attachment,
  Statistics,
  syncDatabase
};