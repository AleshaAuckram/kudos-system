const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir);
}

const dbPath = path.join(dataDir, 'kudos.db');
const db = new sqlite3.Database(dbPath);

const schema = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS kudos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id INTEGER NOT NULL,
  recipient_id INTEGER NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_visible INTEGER NOT NULL DEFAULT 1,
  moderated_by INTEGER,
  moderated_at TEXT,
  moderation_reason TEXT,
  FOREIGN KEY(sender_id) REFERENCES users(id),
  FOREIGN KEY(recipient_id) REFERENCES users(id),
  FOREIGN KEY(moderated_by) REFERENCES users(id)
);
`;

db.exec(schema, (err) => {
  if (err) {
    console.error('Failed to initialize database schema:', err);
    process.exit(1);
  }
});

const seedUsers = [
  { display_name: 'Alice Roberts', email: 'alice.roberts@datacom.local', role: 'user' },
  { display_name: 'Bob Chen', email: 'bob.chen@datacom.local', role: 'user' },
  { display_name: 'Carol Smith', email: 'carol.smith@datacom.local', role: 'user' },
  { display_name: 'Darren Lee', email: 'darren.lee@datacom.local', role: 'admin' }
];

db.serialize(() => {
  const stmt = db.prepare('INSERT OR IGNORE INTO users (display_name, email, role) VALUES (?, ?, ?)');
  seedUsers.forEach((user) => {
    stmt.run(user.display_name, user.email, user.role);
  });
  stmt.finalize();
});

module.exports = db;
