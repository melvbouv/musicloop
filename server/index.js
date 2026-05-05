const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 4000;

const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim())
  : true; // allow all in dev
app.use(cors({ origin: corsOrigins }));
app.use(express.json());

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ── Persistence helpers ──────────────────────────────────────────────────────

const DATA_DIR = process.env.DATA_DIR || __dirname;

function makeStore(filename) {
  const file = path.join(DATA_DIR, filename);
  const load = () => {
    if (!fs.existsSync(file)) return [];
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  };
  const save = (data) => fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return { load, save };
}

const postsStore    = makeStore('posts.json');
const usersStore    = makeStore('users.json');
const followsStore  = makeStore('follows.json');   // [{ followerId, followeeId }]
const likesStore    = makeStore('likes.json');      // [{ userId, postId }]
const commentsStore = makeStore('comments.json');   // [{ id, userId, postId, text, createdAt }]
const collabsStore  = makeStore('collabs.json');    // [{ id, postId, videoFile, authorId, createdAt }]
const notifsStore   = makeStore('notifications.json'); // [{ id, userId, type, fromUserId, postId, read, createdAt }]

function pushNotif(userId, type, extra = {}) {
  if (!userId) return;
  const notifs = notifsStore.load();
  notifs.unshift({ id: uuidv4(), userId, type, read: false, createdAt: new Date().toISOString(), ...extra });
  notifsStore.save(notifs);
}

// ── Video upload ─────────────────────────────────────────────────────────────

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

// ── Posts ────────────────────────────────────────────────────────────────────

app.post('/api/posts', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No video file uploaded' });

  const { bpm, key, instruments, genre, title, authorId } = req.body;

  const bpmNum = parseInt(bpm, 10);
  if (!bpm || isNaN(bpmNum) || bpmNum < 20 || bpmNum > 400)
    return res.status(400).json({ error: 'BPM must be 20–400' });
  if (!key)   return res.status(400).json({ error: 'Key is required' });
  if (!genre) return res.status(400).json({ error: 'Genre is required' });

  const post = {
    id: uuidv4(),
    title: title || 'Untitled',
    videoFile: req.file.filename,
    authorId: authorId || null,
    metadata: {
      bpm: bpmNum,
      key,
      instruments: instruments ? instruments.split(',').map((s) => s.trim()).filter(Boolean) : [],
      genre,
    },
    createdAt: new Date().toISOString(),
  };

  const posts = postsStore.load();
  posts.unshift(post);
  postsStore.save(posts);

  res.status(201).json(post);
});

app.get('/api/posts', (req, res) => res.json(postsStore.load()));

app.get('/api/posts/:id', (req, res) => {
  const post = postsStore.load().find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Not found' });
  res.json(post);
});

// ── Users ────────────────────────────────────────────────────────────────────

app.post('/api/users', (req, res) => {
  const { username } = req.body;
  if (!username || !username.trim())
    return res.status(400).json({ error: 'username required' });

  const users = usersStore.load();
  const existing = users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase());
  if (existing) return res.json(existing); // idempotent: return existing user

  const user = { id: uuidv4(), username: username.trim(), createdAt: new Date().toISOString() };
  users.push(user);
  usersStore.save(users);
  res.status(201).json(user);
});

app.get('/api/users/:id', (req, res) => {
  const users = usersStore.load();
  const user = users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Not found' });

  const follows  = followsStore.load();
  const likes    = likesStore.load();
  const posts    = postsStore.load();

  res.json({
    ...user,
    followerCount:  follows.filter((f) => f.followeeId === user.id).length,
    followingCount: follows.filter((f) => f.followerId === user.id).length,
    likedPostIds:   likes.filter((l) => l.userId === user.id).map((l) => l.postId),
    postIds:        posts.filter((p) => p.authorId === user.id).map((p) => p.id),
  });
});

// ── Follows ───────────────────────────────────────────────────────────────────

// POST /api/follows  { followerId, followeeId }
app.post('/api/follows', (req, res) => {
  const { followerId, followeeId } = req.body;
  if (!followerId || !followeeId) return res.status(400).json({ error: 'followerId and followeeId required' });
  if (followerId === followeeId)  return res.status(400).json({ error: 'Cannot follow yourself' });

  const follows = followsStore.load();
  const exists  = follows.some((f) => f.followerId === followerId && f.followeeId === followeeId);
  if (!exists) {
    follows.push({ followerId, followeeId });
    followsStore.save(follows);
    pushNotif(followeeId, 'new_follower', { fromUserId: followerId });
  }

  const count = follows.filter((f) => f.followeeId === followeeId).length + (exists ? 0 : 1);
  res.json({ following: true, followerCount: exists ? count - 1 : count });
});

// DELETE /api/follows  { followerId, followeeId }
app.delete('/api/follows', (req, res) => {
  const { followerId, followeeId } = req.body;
  if (!followerId || !followeeId) return res.status(400).json({ error: 'followerId and followeeId required' });

  let follows = followsStore.load();
  const before = follows.length;
  follows = follows.filter((f) => !(f.followerId === followerId && f.followeeId === followeeId));
  followsStore.save(follows);

  const count = follows.filter((f) => f.followeeId === followeeId).length;
  res.json({ following: false, followerCount: count });
});

// GET /api/follows/status?followerId=&followeeId=
app.get('/api/follows/status', (req, res) => {
  const { followerId, followeeId } = req.query;
  if (!followerId || !followeeId) return res.status(400).json({ error: 'followerId and followeeId required' });
  const follows = followsStore.load();
  const following = follows.some((f) => f.followerId === followerId && f.followeeId === followeeId);
  const followerCount = follows.filter((f) => f.followeeId === followeeId).length;
  res.json({ following, followerCount });
});

// ── Likes ─────────────────────────────────────────────────────────────────────

app.post('/api/posts/:id/likes', (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId required' });

  const likes  = likesStore.load();
  const exists = likes.some((l) => l.userId === userId && l.postId === req.params.id);
  if (!exists) {
    likes.push({ userId, postId: req.params.id });
    likesStore.save(likes);
    const post = postsStore.load().find((p) => p.id === req.params.id);
    if (post && post.authorId && post.authorId !== userId)
      pushNotif(post.authorId, 'post_liked', { fromUserId: userId, postId: req.params.id });
  }
  const count = likes.filter((l) => l.postId === req.params.id).length + (exists ? 0 : 1);
  res.json({ liked: true, likeCount: count });
});

app.delete('/api/posts/:id/likes', (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId required' });

  let likes = likesStore.load();
  likes = likes.filter((l) => !(l.userId === userId && l.postId === req.params.id));
  likesStore.save(likes);
  const count = likes.filter((l) => l.postId === req.params.id).length;
  res.json({ liked: false, likeCount: count });
});

app.get('/api/posts/:id/likes', (req, res) => {
  const { userId } = req.query;
  const likes = likesStore.load();
  const count = likes.filter((l) => l.postId === req.params.id).length;
  const liked = userId ? likes.some((l) => l.userId === userId && l.postId === req.params.id) : false;
  res.json({ likeCount: count, liked });
});

// ── Comments ──────────────────────────────────────────────────────────────────

app.get('/api/posts/:id/comments', (req, res) => {
  const comments = commentsStore.load().filter((c) => c.postId === req.params.id);
  const users    = usersStore.load();
  const enriched = comments.map((c) => ({
    ...c,
    username: users.find((u) => u.id === c.userId)?.username || 'Unknown',
  }));
  res.json(enriched.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
});

app.post('/api/posts/:id/comments', (req, res) => {
  const { userId, text } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId required' });
  if (!text || !text.trim()) return res.status(400).json({ error: 'text required' });

  const users = usersStore.load();
  const user  = users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const comment = {
    id:        uuidv4(),
    postId:    req.params.id,
    userId,
    text:      text.trim(),
    createdAt: new Date().toISOString(),
  };

  const comments = commentsStore.load();
  comments.push(comment);
  commentsStore.save(comments);

  res.status(201).json({ ...comment, username: user.username });
});

app.delete('/api/comments/:id', (req, res) => {
  const { userId } = req.body;
  let comments = commentsStore.load();
  const comment = comments.find((c) => c.id === req.params.id);
  if (!comment) return res.status(404).json({ error: 'Not found' });
  if (comment.userId !== userId) return res.status(403).json({ error: 'Not your comment' });
  comments = comments.filter((c) => c.id !== req.params.id);
  commentsStore.save(comments);
  res.json({ deleted: true });
});

// ── Collabs ───────────────────────────────────────────────────────────────────

app.post('/api/posts/:id/collabs', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No video file uploaded' });

  const post = postsStore.load().find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const collab = {
    id:        uuidv4(),
    postId:    req.params.id,
    videoFile: req.file.filename,
    authorId:  req.body.authorId || null,
    createdAt: new Date().toISOString(),
  };

  const collabs = collabsStore.load();
  collabs.push(collab);
  collabsStore.save(collabs);

  if (post.authorId && post.authorId !== collab.authorId)
    pushNotif(post.authorId, 'new_collab', { fromUserId: collab.authorId, postId: post.id });

  res.status(201).json(collab);
});

app.get('/api/posts/:id/collabs', (req, res) => {
  const collabs = collabsStore.load().filter((c) => c.postId === req.params.id);
  const users   = usersStore.load();
  const enriched = collabs.map((c) => ({
    ...c,
    authorUsername: users.find((u) => u.id === c.authorId)?.username || null,
  }));
  res.json(enriched.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

// ── Notifications ─────────────────────────────────────────────────────────────

app.get('/api/users/:id/notifications', (req, res) => {
  const notifs = notifsStore.load().filter((n) => n.userId === req.params.id);
  const users  = usersStore.load();
  const enriched = notifs.map((n) => ({
    ...n,
    fromUsername: users.find((u) => u.id === n.fromUserId)?.username || null,
  }));
  res.json(enriched);
});

app.post('/api/users/:id/notifications/read', (req, res) => {
  const notifs = notifsStore.load();
  const updated = notifs.map((n) =>
    n.userId === req.params.id ? { ...n, read: true } : n
  );
  notifsStore.save(updated);
  res.json({ ok: true });
});

// ── Search ────────────────────────────────────────────────────────────────────

app.get('/api/search', (req, res) => {
  const { q = '', genre = '', key = '', bpmMin, bpmMax } = req.query;
  const qLower = q.toLowerCase().trim();

  const posts = postsStore.load();
  const users = usersStore.load();

  const userMap = Object.fromEntries(users.map((u) => [u.id, u.username]));

  let results = posts.map((p) => ({
    ...p,
    authorUsername: userMap[p.authorId] || null,
  }));

  // Filter by username match if q looks like a username query
  if (qLower) {
    results = results.filter((p) => {
      const title  = (p.title || '').toLowerCase();
      const author = (p.authorUsername || '').toLowerCase();
      const g      = (p.metadata?.genre || '').toLowerCase();
      return title.includes(qLower) || author.includes(qLower) || g.includes(qLower);
    });
  }

  if (genre) results = results.filter((p) => p.metadata?.genre?.toLowerCase() === genre.toLowerCase());
  if (key)   results = results.filter((p) => p.metadata?.key === key);
  if (bpmMin) results = results.filter((p) => (p.metadata?.bpm || 0) >= parseInt(bpmMin, 10));
  if (bpmMax) results = results.filter((p) => (p.metadata?.bpm || 0) <= parseInt(bpmMax, 10));

  // Also search users by username
  const matchedUsers = qLower
    ? users.filter((u) => u.username.toLowerCase().includes(qLower))
    : [];

  res.json({ posts: results, users: matchedUsers });
});

// ── Static ────────────────────────────────────────────────────────────────────

app.get('/uploads/:filename', (req, res) => {
  const file = path.join(UPLOADS_DIR, req.params.filename);
  if (!fs.existsSync(file)) return res.status(404).send('Not found');
  res.sendFile(file);
});

app.listen(PORT, () => console.log(`MusicLoop server on :${PORT}`));
