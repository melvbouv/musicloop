const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const DATA_FILE = path.join(__dirname, 'posts.json');
const loadPosts = () => {
  if (!fs.existsSync(DATA_FILE)) return [];
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
};
const savePosts = (posts) => fs.writeFileSync(DATA_FILE, JSON.stringify(posts, null, 2));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('video/')) cb(null, true);
    else cb(new Error('Only video files allowed'));
  },
});

// POST /api/posts — upload video + metadata
app.post('/api/posts', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No video file uploaded' });

  const { bpm, key, instruments, genre, title } = req.body;

  // Basic validation
  const bpmNum = parseInt(bpm, 10);
  if (!bpm || isNaN(bpmNum) || bpmNum < 20 || bpmNum > 400) {
    return res.status(400).json({ error: 'BPM must be 20–400' });
  }
  if (!key) return res.status(400).json({ error: 'Key is required' });
  if (!genre) return res.status(400).json({ error: 'Genre is required' });

  const post = {
    id: uuidv4(),
    title: title || 'Untitled',
    videoFile: req.file.filename,
    metadata: {
      bpm: bpmNum,
      key,
      instruments: instruments ? instruments.split(',').map((s) => s.trim()).filter(Boolean) : [],
      genre,
    },
    createdAt: new Date().toISOString(),
  };

  const posts = loadPosts();
  posts.unshift(post);
  savePosts(posts);

  res.status(201).json(post);
});

// GET /api/posts — list all posts
app.get('/api/posts', (req, res) => {
  res.json(loadPosts());
});

// GET /api/posts/:id — single post
app.get('/api/posts/:id', (req, res) => {
  const post = loadPosts().find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Not found' });
  res.json(post);
});

// Serve video files
app.get('/uploads/:filename', (req, res) => {
  const file = path.join(UPLOADS_DIR, req.params.filename);
  if (!fs.existsSync(file)) return res.status(404).send('Not found');
  res.sendFile(file);
});

app.listen(PORT, () => console.log(`MusicLoop server on :${PORT}`));
