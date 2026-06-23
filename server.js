const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = 8000;

const db = new sqlite3.Database('./data.db');
db.run(`CREATE TABLE IF NOT EXISTS outlet_screenshots (
  outlet_id TEXT PRIMARY KEY,
  area TEXT,
  filename TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, './uploads'),
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    cb(null, req.body.outlet_id + '_' + timestamp + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));
app.use('/public', express.static('public'));
app.set('view engine', 'ejs');
app.set('views', './views');



app.use(session({ secret: 'monitoring', resave: false, saveUninitialized: true }));

function auth(req, res, next) {
  if (req.session.loggedIn) next();
  else res.redirect('/login');
}

let clients = [];


app.post('/reset', (req, res) => {
  if (!req.session.loggedIn) return res.redirect('/login');

  const uploadDir = path.join(__dirname, 'uploads');
  fs.readdir(uploadDir, (err, files) => {
    if (err) return console.error(err);
    files.forEach(file => {
      fs.unlink(path.join(uploadDir, file), err => {
        if (err) console.error(err);
      });
    });
  });

  db.run(`DELETE FROM outlet_screenshots`, (err) => {
    if (err) console.error(err);
    res.redirect('/');
  });
});



app.get('/events', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });
  res.flushHeaders();

  clients.push(res);
  req.on('close', () => {
    clients = clients.filter(c => c !== res);
  });
});

function broadcastUpdate() {
  db.all("SELECT * FROM outlet_screenshots", [], (err, rows) => {
    if (err) return;
    const data = JSON.stringify(rows);
    clients.forEach(res => res.write(`data: ${data}\n\n`));
  });
}

app.get('/login', (req, res) => res.render('login'));
app.post('/login', (req, res) => {
  if (req.body.username === 'admin' && req.body.password === 'admin123') {
    req.session.loggedIn = true;
    res.redirect('/');
  } else {
    res.send('Login gagal');
  }
});
app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));

app.get('/', auth, (req, res) => {
  db.all("SELECT DISTINCT area FROM outlet_screenshots ORDER BY area ASC", [], (err, areaRows) => {
    const areas = areaRows.map(row => row.area).filter(area => !!area);
    res.render('dashboard', { areas });
  });
});

app.post('/upload', upload.single('screenshot'), (req, res) => {
  const body = req.body || {};
  const { outlet_id, area } = body;
  const filename = req.file?.filename;

  if (!outlet_id || !filename) {
    console.warn('Rejected upload: missing outlet_id or screenshot file', {
      hasBody: !!req.body,
      bodyKeys: Object.keys(body),
      hasFile: !!req.file,
      contentType: req.headers['content-type']
    });
    return res.status(400).json({ error: 'outlet_id and screenshot file are required' });
  }

  const now = new Date().toISOString();
  db.get("SELECT filename FROM outlet_screenshots WHERE outlet_id = ?", [outlet_id], (err, row) => {
    if (row && row.filename) fs.unlink(`./uploads/${row.filename}`, () => {});
    db.run("REPLACE INTO outlet_screenshots (outlet_id, area, filename, updated_at) VALUES (?, ?, ?, ?)",
      [outlet_id, area, filename, now], () => {
        broadcastUpdate();
        res.sendStatus(200);
      });
  });
});

app.listen(PORT, () => console.log("✅ SSE Server jalan di http://localhost:" + PORT));

// Route untuk reset data (hapus DB + screenshot)
app.post('/reset', (req, res) => {
  if (!req.session.loggedIn) {
    return res.redirect('/login');
  }

  // Hapus semua file screenshot di folder uploads
  const uploadDir = path.join(__dirname, 'uploads');
  fs.readdir(uploadDir, (err, files) => {
    if (err) return console.error(err);
    files.forEach(file => {
      fs.unlink(path.join(uploadDir, file), err => {
        if (err) console.error(err);
      });
    });
  });

  // Hapus semua data dari database
  db.run(`DELETE FROM outlet_screenshots`, (err) => {
    if (err) {
      console.error(err);
    }
    res.redirect('/');
  });
});
