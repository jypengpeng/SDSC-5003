/**
 * 附件模型 (Attachment Model)
 * 存储上传的图片和文件信息
 */

import { DataTypes, Op } from 'sequelize';
import sequelize from '../database/config.js';

const Attachment = sequelize.define('attachments', {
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
  message_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'messages',
      key: 'id'
    }
  },
  filename: {
    type: DataTypes.STRING(255),
    allowNull: false,
    comment: '原始文件名'
  },
  filepath: {
    type: DataTypes.STRING(500),
    allowNull: false,
    comment: '服务器存储路径'
  },
  mimetype: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: 'MIME类型'
  },
  size: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '文件大小(bytes)'
  }
}, {
  indexes: [
    { fields: ['user_id'] },
    { fields: ['message_id'] },
    { fields: ['created_at'] }
  ],
  // 只有 created_at，没有 updated_at
  updatedAt: false
});

// 类方法：获取用户的所有附件
Attachment.getByUser = async function(userId, options = {}) {
  const { page = 1, limit = 50 } = options;
  const offset = (page - 1) * limit;
  
  const { count, rows } = await Attachment.findAndCountAll({
    where: { user_id: userId },
    order: [['created_at', 'DESC']],
    limit,
    offset
  });
  
  return {
    attachments: rows,
    pagination: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit)
    }
  };
};

// 类方法：统计附件数量
Attachment.countByDateRange = async function(startDate, endDate) {
  return Attachment.count({
    where: {
      created_at: {
        [Op.between]: [startDate, endDate]
      }
    }
  });
};

// 类方法：获取存储空间使用情况
Attachment.getStorageUsage = async function(userId = null) {
  const whereClause = userId ? { user_id: userId } : {};
  
  const result = await Attachment.findOne({
    where: whereClause,
    attributes: [
      [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      [sequelize.fn('SUM', sequelize.col('size')), 'totalSize']
    ],
    raw: true
  });
  
  return {
    count: parseInt(result.count) || 0,
    totalSize: parseInt(result.totalSize) || 0,
    totalSizeMB: ((parseInt(result.totalSize) || 0) / (1024 * 1024)).toFixed(2)
  };
};

export default Attachment;