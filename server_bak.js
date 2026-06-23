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


// Auto delete screenshots older than 1 hour (WIB)


app.use(session({ secret: 'monitoring', resave: false, saveUninitialized: true }));

function auth(req, res, next) {
  if (req.session.loggedIn) next();
  else res.redirect('/login');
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

app.get('/', (req, res) => {
  db.all("SELECT DISTINCT area FROM outlet_screenshots", [], (err, areaRows) => {
    const areas = areaRows.map(row => row.area);
    res.render('dashboard', { areas });
  });
});

app.post('/upload', upload.single('screenshot'), (req, res) => {
  const { outlet_id, area } = req.body;
  const filename = req.file.filename;
  const now = new Date().toISOString();
  db.get("SELECT filename FROM outlet_screenshots WHERE outlet_id = ?", [outlet_id], (err, row) => {
    if (row && row.filename) fs.unlink(`./uploads/${row.filename}`, () => {});
    db.run("REPLACE INTO outlet_screenshots (outlet_id, area, filename, updated_at) VALUES (?, ?, ?, ?)",
      [outlet_id, area, filename, now], () => res.sendStatus(200));
  });
});


app.get('/api/latest', (req, res) => {
  db.all("SELECT * FROM outlet_screenshots", [], (err, rows) => {
    if (err) return res.sendStatus(500);
    res.json(rows);
  });
});


app.listen(PORT, () => console.log("✅ Server jalan di http://localhost:" + PORT));
