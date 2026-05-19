const express = require('express');
const path = require('path');
const cors = require('cors');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function getUserById(userId) {
  return new Promise((resolve, reject) => {
    db.get('SELECT id, display_name, email, role FROM users WHERE id = ?', [userId], (err, row) => {
      if (err) return reject(err);
      resolve(row || null);
    });
  });
}

async function authMiddleware(req, res, next) {
  const userId = req.header('x-user-id');
  if (!userId) {
    return res.status(401).json({ message: 'Authentication required. Set X-User-Id header.' });
  }

  try {
    const user = await getUserById(userId);
    if (!user) {
      return res.status(401).json({ message: 'Authenticated user not found.' });
    }
    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ message: 'Failed to authenticate user.' });
  }
}

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Administrator privileges required.' });
  }
  next();
}

app.get('/api/users', (req, res) => {
  db.all('SELECT id, display_name, role FROM users ORDER BY display_name', [], (err, rows) => {
    if (err) {
      console.error('Failed to load users:', err);
      return res.status(500).json({ message: 'Unable to retrieve users.' });
    }
    res.json(rows);
  });
});

app.get('/api/kudos', (req, res) => {
  const visible = req.query.visible === '0' ? 0 : 1;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(5, parseInt(req.query.limit, 10) || 20));
  const offset = (page - 1) * limit;

  const query = `
    SELECT k.id,
           k.sender_id,
           k.recipient_id,
           k.message,
           k.created_at,
           k.is_visible,
           k.moderated_by,
           k.moderated_at,
           k.moderation_reason,
           sender.display_name AS sender_name,
           recipient.display_name AS recipient_name
    FROM kudos k
    JOIN users sender ON sender.id = k.sender_id
    JOIN users recipient ON recipient.id = k.recipient_id
    WHERE k.is_visible = ?
    ORDER BY k.created_at DESC
    LIMIT ? OFFSET ?
  `;

  db.all(query, [visible, limit, offset], (err, rows) => {
    if (err) {
      console.error('Failed to load kudos feed:', err);
      return res.status(500).json({ message: 'Unable to retrieve kudos feed.' });
    }
    res.json(rows);
  });
});

app.post('/api/kudos', authMiddleware, (req, res) => {
  const senderId = req.user.id;
  const { recipientId, message } = req.body;

  if (!recipientId || !message || typeof message !== 'string') {
    return res.status(400).json({ message: 'Recipient and message are required.' });
  }

  const trimmedMessage = message.trim();
  if (trimmedMessage.length === 0 || trimmedMessage.length > 500) {
    return res.status(400).json({ message: 'Message must be between 1 and 500 characters.' });
  }

  if (recipientId === senderId) {
    return res.status(400).json({ message: 'You cannot send kudos to yourself.' });
  }

  db.get('SELECT id FROM users WHERE id = ?', [recipientId], (err, recipient) => {
    if (err) {
      console.error('Recipient validation failed:', err);
      return res.status(500).json({ message: 'Unable to validate recipient.' });
    }

    if (!recipient) {
      return res.status(400).json({ message: 'Selected recipient does not exist.' });
    }

    db.run(
      'INSERT INTO kudos (sender_id, recipient_id, message) VALUES (?, ?, ?)',
      [senderId, recipientId, trimmedMessage],
      function (insertErr) {
        if (insertErr) {
          console.error('Failed to save kudos:', insertErr);
          return res.status(500).json({ message: 'Unable to submit kudos.' });
        }
        res.status(201).json({ id: this.lastID, message: 'Kudos submitted successfully.' });
      }
    );
  });
});

app.post('/api/kudos/:id/hide', authMiddleware, adminOnly, (req, res) => {
  const kudosId = parseInt(req.params.id, 10);
  const reason = (req.body.reason || '').trim();

  if (!kudosId || !reason) {
    return res.status(400).json({ message: 'Moderation reason is required.' });
  }

  const now = new Date().toISOString();
  db.run(
    `UPDATE kudos
     SET is_visible = 0,
         moderated_by = ?,
         moderated_at = ?,
         moderation_reason = ?
     WHERE id = ?`,
    [req.user.id, now, reason, kudosId],
    function (err) {
      if (err) {
        console.error('Failed to hide kudos:', err);
        return res.status(500).json({ message: 'Unable to hide kudos.' });
      }
      if (this.changes === 0) {
        return res.status(404).json({ message: 'Kudos item not found.' });
      }
      res.json({ message: 'Kudos hidden successfully.' });
    }
  );
});

app.delete('/api/kudos/:id', authMiddleware, adminOnly, (req, res) => {
  const kudosId = parseInt(req.params.id, 10);
  if (!kudosId) {
    return res.status(400).json({ message: 'Kudos ID is required.' });
  }

  db.run('DELETE FROM kudos WHERE id = ?', [kudosId], function (err) {
    if (err) {
      console.error('Failed to delete kudos:', err);
      return res.status(500).json({ message: 'Unable to delete kudos.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ message: 'Kudos item not found.' });
    }
    res.json({ message: 'Kudos deleted successfully.' });
  });
});

app.get('/api/me', authMiddleware, (req, res) => {
  res.json(req.user);
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Kudos system listening on http://localhost:${PORT}`);
});
