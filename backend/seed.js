import { db, run } from './db.js';

const hospitals = [
  {
    name: 'AIIMS Delhi',
    city: 'Delhi',
    area: 'Ansari Nagar',
    emergencyInfo: '24x7 trauma center, emergency hotline: 011-26594404',
    lat: 28.5672,
    lng: 77.2100,
    baselineWait: 50,
    baselineCrowd: 'High'
  },
  {
    name: 'Safdarjung Hospital',
    city: 'Delhi',
    area: 'Ring Road',
    emergencyInfo: 'Emergency block open 24x7, ambulance support available',
    lat: 28.5665,
    lng: 77.1999,
    baselineWait: 38,
    baselineCrowd: 'Medium'
  },
  {
    name: 'Kokilaben Dhirubhai Ambani Hospital',
    city: 'Mumbai',
    area: 'Andheri West',
    emergencyInfo: 'Emergency department with critical care and stroke unit',
    lat: 19.1312,
    lng: 72.8266,
    baselineWait: 30,
    baselineCrowd: 'Medium'
  },
  {
    name: 'KEM Hospital',
    city: 'Mumbai',
    area: 'Parel',
    emergencyInfo: 'Major public emergency facility, trauma and burn care available',
    lat: 18.9988,
    lng: 72.8426,
    baselineWait: 45,
    baselineCrowd: 'High'
  },
  {
    name: 'Manipal Hospital Old Airport Road',
    city: 'Bengaluru',
    area: 'HAL',
    emergencyInfo: '24-hour emergency and ambulance service with ICU backup',
    lat: 12.9588,
    lng: 77.6496,
    baselineWait: 28,
    baselineCrowd: 'Medium'
  },
  {
    name: 'Narayana Health City',
    city: 'Bengaluru',
    area: 'Bommasandra',
    emergencyInfo: 'Emergency care with multi-specialty support and trauma unit',
    lat: 12.8007,
    lng: 77.7043,
    baselineWait: 22,
    baselineCrowd: 'Low'
  }
];

const users = [
  { username: 'admin', password: 'admin123', role: 'admin' },
  { username: 'user1', password: 'user123', role: 'user' }
];

async function seed() {
  await run(`
    CREATE TABLE IF NOT EXISTS hospitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      area TEXT NOT NULL,
      emergencyInfo TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      baselineWait INTEGER NOT NULL,
      baselineCrowd TEXT NOT NULL
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospitalId INTEGER NOT NULL,
      crowdLevel TEXT NOT NULL,
      waitTime INTEGER NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (hospitalId) REFERENCES hospitals (id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL
    )
  `);

  await run('DELETE FROM reports');
  await run('DELETE FROM hospitals');
  await run('DELETE FROM users');

  for (const hospital of hospitals) {
    await run(
      `INSERT INTO hospitals
      (name, city, area, emergencyInfo, lat, lng, baselineWait, baselineCrowd)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        hospital.name,
        hospital.city,
        hospital.area,
        hospital.emergencyInfo,
        hospital.lat,
        hospital.lng,
        hospital.baselineWait,
        hospital.baselineCrowd
      ]
    );
  }

  for (const user of users) {
    await run('INSERT INTO users (username, password, role) VALUES (?, ?, ?)', [
      user.username,
      user.password,
      user.role
    ]);
  }

  console.log('Database seeded successfully.');
  db.close();
}

seed().catch((error) => {
  console.error('Seeding failed:', error);
  db.close();
  process.exit(1);
});
