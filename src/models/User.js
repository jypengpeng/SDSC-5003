/**
 * 用户模型 (User Model)
 * 存储用户账户信息
 */

import { DataTypes } from 'sequelize';
import bcrypt from 'bcryptjs';
import sequelize from '../database/config.js';

const User = sequelize.define('users', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  username: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: {
      msg: '用户名已存在'
    },
    validate: {
      notEmpty: { msg: '用户名不能为空' },
      len: { args: [2, 50], msg: '用户名长度需在2-50字符之间' }
    }
  },
  email: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: {
      msg: '邮箱已被注册'
    },
    validate: {
      isEmail: { msg: '请输入有效的邮箱地址' }
    }
  },
  password_hash: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  avatar: {
    type: DataTypes.STRING(255),
    allowNull: true,
    defaultValue: null
  },
  role: {
    type: DataTypes.ENUM('user', 'admin'),
    defaultValue: 'user'
  }
}, {
  indexes: [
    { fields: ['username'] },
    { fields: ['email'] }
  ],
  hooks: {
    // 创建用户前自动加密密码
    beforeCreate: async (user) => {
      if (user.password_hash) {
        const salt = await bcrypt.genSalt(10);
        user.password_hash = await bcrypt.hash(user.password_hash, salt);
      }
    },
    // 更新用户时如果密码变化则重新加密
    beforeUpdate: async (user) => {
      if (user.changed('password_hash')) {
        const salt = await bcrypt.genSalt(10);
        user.password_hash = await bcrypt.hash(user.password_hash, salt);
      }
    }
  }
});

// 实例方法：验证密码
User.prototype.validatePassword = async function(password) {
  return bcrypt.compare(password, this.password_hash);
};

// 实例方法：转为安全的JSON（不包含密码）
User.prototype.toSafeJSON = function() {
  const values = { ...this.get() };
  delete values.password_hash;
  return values;
};

// 类方法：通过邮箱或用户名查找用户
User.findByCredentials = async function(identifier) {
  return User.findOne({
    where: {
      [sequelize.Sequelize.Op.or]: [
        { email: identifier },
        { username: identifier }
      ]
    }
  });
};

export default User;