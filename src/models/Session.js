/**
 * 会话模型 (Session Model)
 * 存储聊天会话信息
 */

import { DataTypes } from 'sequelize';
import sequelize from '../database/config.js';

const Session = sequelize.define('sessions', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: true,
    defaultValue: '新对话'
  },
  model_id: {
    type: DataTypes.STRING(100),
    allowNull: true,
    defaultValue: 'gemini-2.0-flash-thinking-exp-01-21'
  },
  system_instruction: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  config: {
    type: DataTypes.TEXT,
    allowNull: true,
    // 存储为JSON字符串
    get() {
      const value = this.getDataValue('config');
      return value ? JSON.parse(value) : null;
    },
    set(value) {
      this.setDataValue('config', value ? JSON.stringify(value) : null);
    }
  },
  is_deleted: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
}, {
  indexes: [
    { fields: ['user_id'] },
    { fields: ['created_at'] },
    { fields: ['is_deleted'] }
  ],
  // 默认查询排除已删除的会话
  defaultScope: {
    where: {
      is_deleted: false
    }
  },
  scopes: {
    // 包含已删除会话的查询范围
    withDeleted: {
      where: {}
    }
  }
});

// 实例方法：软删除
Session.prototype.softDelete = async function() {
  this.is_deleted = true;
  return this.save();
};

// 实例方法：恢复删除
Session.prototype.restore = async function() {
  this.is_deleted = false;
  return this.save();
};

// 类方法：获取用户的会话列表（带分页）
Session.getByUser = async function(userId, options = {}) {
  const { page = 1, limit = 20, includeDeleted = false } = options;
  const offset = (page - 1) * limit;
  
  const queryOptions = {
    where: { user_id: userId },
    order: [['updated_at', 'DESC']],
    limit,
    offset
  };
  
  if (!includeDeleted) {
    queryOptions.where.is_deleted = false;
  }
  
  const { count, rows } = await Session.findAndCountAll(queryOptions);
  
  return {
    sessions: rows,
    pagination: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit)
    }
  };
};

export default Session;