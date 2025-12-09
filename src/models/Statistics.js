/**
 * 统计模型 (Statistics Model)
 * 存储每日统计数据
 */

import { DataTypes, Op } from 'sequelize';
import sequelize from '../database/config.js';

const Statistics = sequelize.define('statistics', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    unique: true
  },
  total_users: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  new_users: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  total_sessions: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  new_sessions: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  total_messages: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  new_messages: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  total_images: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  new_images: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  indexes: [
    { fields: ['date'], unique: true }
  ],
  updatedAt: false
});

// 类方法：获取或创建今日统计记录
Statistics.getOrCreateToday = async function() {
  const today = new Date().toISOString().split('T')[0];
  const [record, created] = await Statistics.findOrCreate({
    where: { date: today },
    defaults: { date: today }
  });
  return record;
};

// 类方法：更新今日统计
Statistics.updateToday = async function(data) {
  const record = await Statistics.getOrCreateToday();
  return record.update(data);
};

// 类方法：获取日期范围内的统计数据
Statistics.getByDateRange = async function(startDate, endDate) {
  return Statistics.findAll({
    where: {
      date: {
        [Op.between]: [startDate, endDate]
      }
    },
    order: [['date', 'ASC']]
  });
};

// 类方法：获取最近N天的统计数据
Statistics.getRecentDays = async function(days = 30) {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return Statistics.getByDateRange(
    startDate.toISOString().split('T')[0],
    endDate.toISOString().split('T')[0]
  );
};

// 类方法：增加计数器
Statistics.incrementCounter = async function(field, amount = 1) {
  const record = await Statistics.getOrCreateToday();
  await record.increment(field, { by: amount });
  return record.reload();
};

export default Statistics;