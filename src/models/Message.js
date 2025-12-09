/**
 * 消息模型 (Message Model)
 * 存储聊天消息内容
 */

import { DataTypes, Op } from 'sequelize';
import sequelize from '../database/config.js';

const Message = sequelize.define('messages', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  session_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'sessions',
      key: 'id'
    }
  },
  role: {
    type: DataTypes.ENUM('user', 'model', 'system'),
    allowNull: false
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  images: {
    type: DataTypes.TEXT,
    allowNull: true,
    // 存储为JSON数组
    get() {
      const value = this.getDataValue('images');
      return value ? JSON.parse(value) : [];
    },
    set(value) {
      this.setDataValue('images', value ? JSON.stringify(value) : null);
    }
  },
  metadata: {
    type: DataTypes.TEXT,
    allowNull: true,
    // 存储thinking等元数据
    get() {
      const value = this.getDataValue('metadata');
      return value ? JSON.parse(value) : null;
    },
    set(value) {
      this.setDataValue('metadata', value ? JSON.stringify(value) : null);
    }
  },
  tokens_used: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  indexes: [
    { fields: ['session_id'] },
    { fields: ['created_at'] },
    { fields: ['role'] }
  ],
  // 禁用 updated_at，消息创建后不应修改
  updatedAt: false
});

// 类方法：获取会话的所有消息
Message.getBySession = async function(sessionId, options = {}) {
  const { page = 1, limit = 100, order = 'ASC' } = options;
  const offset = (page - 1) * limit;
  
  const { count, rows } = await Message.findAndCountAll({
    where: { session_id: sessionId },
    order: [['created_at', order]],
    limit,
    offset
  });
  
  return {
    messages: rows,
    pagination: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit)
    }
  };
};

// 类方法：全文搜索消息
Message.search = async function(userId, keyword, options = {}) {
  const { page = 1, limit = 20 } = options;
  const offset = (page - 1) * limit;
  
  // SQLite的LIKE搜索（对于MySQL可以使用MATCH AGAINST）
  const { count, rows } = await Message.findAndCountAll({
    where: {
      content: {
        [Op.like]: `%${keyword}%`
      }
    },
    include: [{
      association: 'session',
      where: { user_id: userId, is_deleted: false },
      attributes: ['id', 'title']
    }],
    order: [['created_at', 'DESC']],
    limit,
    offset
  });
  
  return {
    messages: rows,
    pagination: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit)
    }
  };
};

// 类方法：统计消息数量
Message.countByDateRange = async function(startDate, endDate) {
  return Message.count({
    where: {
      created_at: {
        [Op.between]: [startDate, endDate]
      }
    }
  });
};

export default Message;