import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { all, get, run } from './db.js';

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'mediqueue-secret';

app.use(cors());
app.use(express.json());

const CROWD_WEIGHT = {
  Low: 0.8,
  Medium: 1,
  High: 1.25
};

function calculatePrediction(baselineWait, baselineCrowd, reports) {
  if (!reports.length) {
    return {
      predictedWaitTime: baselineWait,
      crowdLevel: baselineCrowd,
      reportsCount: 0
    };
  }

  const avgWait = reports.reduce((sum, report) => sum + report.waitTime, 0) / reports.length;
  const crowdScores = reports.map((report) => CROWD_WEIGHT[report.crowdLevel] || 1);
  const avgCrowdScore = crowdScores.reduce((sum, score) => sum + score, 0) / crowdScores.length;

  const blended = Math.round((baselineWait * 0.4 + avgWait * 0.6) * avgCrowdScore);

  let crowdLevel = 'Medium';
  if (avgCrowdScore < 0.95) crowdLevel = 'Low';
  if (avgCrowdScore > 1.1) crowdLevel = 'High';

  return {
    predictedWaitTime: blended,
    crowdLevel,
    reportsCount: reports.length
  };
}

function authRequired(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing token' });
  }

  const token = header.slice(7);
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function adminRequired(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = await get('SELECT id, username, role, password FROM users WHERE username = ?', [username]);
  if (!user || user.password !== password) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, {
    expiresIn: '8h'
  });

  return res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
});

app.get('/api/hospitals', async (req, res) => {
  const search = req.query.search?.toString().trim() || '';
  const city = req.query.city?.toString().trim() || '';

  const params = [];
  let query = 'SELECT * FROM hospitals WHERE 1=1';

  if (search) {
    query += ' AND (name LIKE ? OR area LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  if (city) {
    query += ' AND city = ?';
    params.push(city);
  }

  const hospitals = await all(query, params);
  const result = [];

  for (const hospital of hospitals) {
    const reports = await all(
      'SELECT crowdLevel, waitTime FROM reports WHERE hospitalId = ? AND createdAt >= datetime("now", "-6 hours")',
      [hospital.id]
    );
    const prediction = calculatePrediction(hospital.baselineWait, hospital.baselineCrowd, reports);
    result.push({ ...hospital, ...prediction });
  }

  return res.json(result);
});

app.get('/api/hospitals/:id', async (req, res) => {
  const hospital = await get('SELECT * FROM hospitals WHERE id = ?', [req.params.id]);
  if (!hospital) return res.status(404).json({ error: 'Hospital not found' });

  const reports = await all(
    'SELECT crowdLevel, waitTime, createdAt FROM reports WHERE hospitalId = ? ORDER BY createdAt DESC LIMIT 20',
    [req.params.id]
  );

  const prediction = calculatePrediction(hospital.baselineWait, hospital.baselineCrowd, reports);
  return res.json({ ...hospital, ...prediction, recentReports: reports });
});

app.post('/api/reports', authRequired, async (req, res) => {
  const { hospitalId, crowdLevel, waitTime } = req.body;
  if (!hospitalId || !crowdLevel || !waitTime) {
    return res.status(400).json({ error: 'hospitalId, crowdLevel, and waitTime are required' });
  }

  if (!['Low', 'Medium', 'High'].includes(crowdLevel)) {
    return res.status(400).json({ error: 'Invalid crowd level' });
  }

  await run('INSERT INTO reports (hospitalId, crowdLevel, waitTime) VALUES (?, ?, ?)', [
    hospitalId,
    crowdLevel,
    Number(waitTime)
  ]);

  return res.status(201).json({ message: 'Report submitted' });
});

app.get('/api/compare', async (req, res) => {
  const { city } = req.query;
  if (!city) return res.status(400).json({ error: 'city query parameter is required' });

  const hospitals = await all('SELECT * FROM hospitals WHERE city = ?', [city]);
  const enriched = [];

  for (const hospital of hospitals) {
    const reports = await all(
      'SELECT crowdLevel, waitTime FROM reports WHERE hospitalId = ? AND createdAt >= datetime("now", "-6 hours")',
      [hospital.id]
    );
    enriched.push({
      id: hospital.id,
      name: hospital.name,
      area: hospital.area,
      ...calculatePrediction(hospital.baselineWait, hospital.baselineCrowd, reports)
    });
  }

  enriched.sort((a, b) => a.predictedWaitTime - b.predictedWaitTime);
  return res.json(enriched);
});

app.get('/api/emergency', async (_req, res) => {
  const hospitals = await all(
    'SELECT id, name, city, area, emergencyInfo, baselineCrowd, baselineWait FROM hospitals ORDER BY city, name'
  );
  return res.json(hospitals);
});

app.get('/api/admin/stats', authRequired, adminRequired, async (_req, res) => {
  const hospitalCount = await get('SELECT COUNT(*) as count FROM hospitals');
  const reportCount = await get('SELECT COUNT(*) as count FROM reports');
  const latestReports = await all(
    `SELECT r.id, h.name as hospitalName, r.crowdLevel, r.waitTime, r.createdAt
     FROM reports r
     JOIN hospitals h ON h.id = r.hospitalId
     ORDER BY r.createdAt DESC
     LIMIT 10`
  );

  return res.json({
    hospitalCount: hospitalCount.count,
    reportCount: reportCount.count,
    latestReports
  });
});

app.listen(PORT, () => {
  console.log(`MediQueue India backend running on port ${PORT}`);
});
