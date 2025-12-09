/**
 * 数据库种子脚本
 * 添加测试数据
 * 运行: npm run db:seed
 */

import sequelize from './config.js';
import { User, Session, Message, Statistics, syncDatabase } from '../models/index.js';

async function seedDatabase() {
  console.log('🌱 开始添加测试数据...\n');
  
  try {
    // 确保表结构存在
    await syncDatabase(false);
    
    // 1. 创建测试用户
    console.log('👤 创建测试用户...');
    
    const adminUser = await User.findOrCreate({
      where: { email: 'admin@example.com' },
      defaults: {
        username: 'admin',
        email: 'admin@example.com',
        password_hash: 'admin123', // 会自动加密
        role: 'admin'
      }
    });
    console.log(`   - 管理员: admin@example.com / admin123`);
    
    const testUser = await User.findOrCreate({
      where: { email: 'test@example.com' },
      defaults: {
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'test123', // 会自动加密
        role: 'user'
      }
    });
    console.log(`   - 测试用户: test@example.com / test123`);
    
    const demoUser = await User.findOrCreate({
      where: { email: 'demo@example.com' },
      defaults: {
        username: 'demo',
        email: 'demo@example.com',
        password_hash: 'demo123',
        role: 'user'
      }
    });
    console.log(`   - 演示用户: demo@example.com / demo123`);
    
    // 2. 为测试用户创建示例会话和消息
    console.log('\n💬 创建示例会话...');
    
    const userId = testUser[0].id;
    
    // 会话1：图像生成对话
    const session1 = await Session.create({
      user_id: userId,
      title: '生成一只可爱的猫咪',
      model_id: 'gemini-2.0-flash-exp',
      system_instruction: '你是一个图像生成助手，专门帮助用户生成高质量的图片。'
    });
    
    await Message.bulkCreate([
      {
        session_id: session1.id,
        role: 'user',
        content: '请帮我生成一只橘色的猫咪，它在阳光下打盹'
      },
      {
        session_id: session1.id,
        role: 'model',
        content: '好的，我来帮你生成这张图片。这是一只温暖阳光下的橘猫，毛色金黄，正在惬意地打盹。',
        images: JSON.stringify(['/uploads/demo/cat_sleeping.png']),
        metadata: JSON.stringify({ thinking: '分析用户需求，生成温馨场景的橘猫图片' })
      }
    ]);
    console.log(`   - 会话: "${session1.title}"`);
    
    // 会话2：代码助手对话
    const session2 = await Session.create({
      user_id: userId,
      title: 'JavaScript数组操作问题',
      model_id: 'gemini-2.0-flash-thinking-exp-01-21'
    });
    
    await Message.bulkCreate([
      {
        session_id: session2.id,
        role: 'user',
        content: '如何在JavaScript中去除数组中的重复元素？'
      },
      {
        session_id: session2.id,
        role: 'model',
        content: `在JavaScript中，有几种方法可以去除数组中的重复元素：

1. **使用Set**（推荐）:
\`\`\`javascript
const arr = [1, 2, 2, 3, 3, 4];
const unique = [...new Set(arr)];
// 结果: [1, 2, 3, 4]
\`\`\`

2. **使用filter**:
\`\`\`javascript
const unique = arr.filter((item, index) => arr.indexOf(item) === index);
\`\`\`

3. **使用reduce**:
\`\`\`javascript
const unique = arr.reduce((acc, curr) => {
  if (!acc.includes(curr)) acc.push(curr);
  return acc;
}, []);
\`\`\`

Set方法是最简洁高效的方式！`,
        metadata: JSON.stringify({ 
          thinking: '用户询问数组去重，需要给出多种解决方案并比较',
          tokens_used: 256
        })
      }
    ]);
    console.log(`   - 会话: "${session2.title}"`);
    
    // 会话3：创意写作
    const session3 = await Session.create({
      user_id: userId,
      title: '帮我写一首关于秋天的诗',
      model_id: 'gemini-2.0-flash-exp'
    });
    
    await Message.bulkCreate([
      {
        session_id: session3.id,
        role: 'user',
        content: '请帮我写一首关于秋天的现代诗，要有落叶和晚霞的意象'
      },
      {
        session_id: session3.id,
        role: 'model',
        content: `**秋日私语**

落叶不是凋零
是大地寄给天空的明信片
盖着夕阳的印章

晚霞铺陈半边天
像打翻的调色盘
把归鸟的翅膀
染成温暖的橙红

风过，叶落
每一片都是一句
来不及说出口的告别

而我站在这里
收集着秋天散落的诗句
等待下一个春天
再次寄出`
      }
    ]);
    console.log(`   - 会话: "${session3.title}"`);
    
    // 3. 创建统计数据
    console.log('\n📊 创建统计数据...');
    
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      await Statistics.findOrCreate({
        where: { date: dateStr },
        defaults: {
          date: dateStr,
          total_users: 3 + Math.floor(Math.random() * 10),
          new_users: Math.floor(Math.random() * 3),
          total_sessions: 10 + Math.floor(Math.random() * 20),
          new_sessions: 2 + Math.floor(Math.random() * 5),
          total_messages: 50 + Math.floor(Math.random() * 100),
          new_messages: 10 + Math.floor(Math.random() * 30),
          total_images: 20 + Math.floor(Math.random() * 30),
          new_images: Math.floor(Math.random() * 10)
        }
      });
    }
    console.log(`   - 创建了7天的统计数据`);
    
    console.log('\n✅ 测试数据添加完成！');
    console.log('\n📝 测试账号:');
    console.log('   - 管理员: admin@example.com / admin123');
    console.log('   - 普通用户: test@example.com / test123');
    console.log('   - 演示用户: demo@example.com / demo123\n');
    
  } catch (error) {
    console.error('❌ 添加测试数据失败:', error);
    throw error;
  } finally {
    await sequelize.close();
  }
}

// 运行种子脚本
seedDatabase().catch(err => {
  console.error('种子脚本执行失败:', err);
  process.exit(1);
});