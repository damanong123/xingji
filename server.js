const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'xingji-courier-secret-key-2024';

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(USERS_FILE)) {
  fs.writeFileSync(USERS_FILE, JSON.stringify([]));
}

const loadUsers = () => {
  try {
    const data = fs.readFileSync(USERS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
};

const saveUsers = (users) => {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
};

const getTitle = (deliveries) => {
  if (deliveries >= 100) return '银河大帝';
  if (deliveries >= 50) return '星际指挥官';
  if (deliveries >= 30) return '太空船长';
  if (deliveries >= 20) return '资深快递员';
  if (deliveries >= 10) return '熟练快递员';
  if (deliveries >= 5) return '新手快递员';
  return '实习生';
};

const getLevel = (deliveries) => {
  return Math.floor(deliveries / 10) + 1;
};

app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ message: '用户名和密码不能为空' });
    }
    
    const users = loadUsers();
    
    if (users.find(u => u.username === username)) {
      return res.status(400).json({ message: '用户名已存在' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
      id: Date.now(),
      username,
      password: hashedPassword,
      deliveries: 0,
      createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    saveUsers(users);
    
    const token = jwt.sign({ userId: newUser.id, username: newUser.username }, JWT_SECRET, { expiresIn: '24h' });
    
    res.status(201).json({
      message: '注册成功',
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        deliveries: newUser.deliveries,
        title: getTitle(newUser.deliveries),
        level: getLevel(newUser.deliveries)
      }
    });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ message: '用户名和密码不能为空' });
    }
    
    const users = loadUsers();
    const user = users.find(u => u.username === username);
    
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: '用户名或密码错误' });
    }
    
    const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
    
    res.json({
      message: '登录成功',
      token,
      user: {
        id: user.id,
        username: user.username,
        deliveries: user.deliveries,
        title: getTitle(user.deliveries),
        level: getLevel(user.deliveries)
      }
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: '未授权' });
  }
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Token 无效' });
  }
};

app.get('/api/user', authMiddleware, (req, res) => {
  try {
    const users = loadUsers();
    const user = users.find(u => u.id === req.user.userId);
    
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }
    
    res.json({
      id: user.id,
      username: user.username,
      deliveries: user.deliveries,
      title: getTitle(user.deliveries),
      level: getLevel(user.deliveries)
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

app.post('/api/game/complete', authMiddleware, (req, res) => {
  try {
    const users = loadUsers();
    const userIndex = users.findIndex(u => u.id === req.user.userId);
    
    if (userIndex === -1) {
      return res.status(404).json({ message: '用户不存在' });
    }
    
    users[userIndex].deliveries += 1;
    saveUsers(users);
    
    const updatedUser = users[userIndex];
    
    res.json({
      message: '配送完成',
      deliveries: updatedUser.deliveries,
      title: getTitle(updatedUser.deliveries),
      level: getLevel(updatedUser.deliveries)
    });
  } catch (error) {
    console.error('完成游戏错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

app.get('/api/leaderboard', (req, res) => {
  try {
    const users = loadUsers();
    
    const leaderboard = users
      .map(user => ({
        id: user.id,
        username: user.username,
        deliveries: user.deliveries,
        title: getTitle(user.deliveries),
        level: getLevel(user.deliveries)
      }))
      .sort((a, b) => b.deliveries - a.deliveries)
      .slice(0, 10);
    
    res.json(leaderboard);
  } catch (error) {
    console.error('获取排行榜错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

app.listen(PORT, () => {
  console.log(`星际快递员服务器运行在 http://localhost:${PORT}`);
});
