import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import './App.css';

const BASE_URL = process.env.REACT_APP_API_URL || '';
const API = BASE_URL + '/api';

const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
               'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm'];
const GENRES = ['Hip-Hop', 'Pop', 'Rock', 'Jazz', 'Electronic', 'R&B', 'Classical', 'Country', 'Metal', 'Other'];

// ── Auth context ──────────────────────────────────────────────────────────────

const AuthContext = createContext(null);

function useAuth() { return useContext(AuthContext); }

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ml_user')); } catch { return null; }
  });

  const login = async (username) => {
    const res  = await fetch(`${API}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    localStorage.setItem('ml_user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('ml_user');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

// ── Login gate ────────────────────────────────────────────────────────────────

function LoginScreen() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [error, setError]       = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim()) return;
    try { await login(username.trim()); }
    catch (err) { setError(err.message); }
  };

  return (
    <div className="login-screen">
      <h1>🎵 MusicLoop</h1>
      <p>Pick a username to get started</p>
      <form onSubmit={handleSubmit}>
        {error && <div className="error">{error}</div>}
        <input
          value={username}
          onChange={e => setUsername(e.target.value)}
          placeholder="your_username"
          autoFocus
        />
        <button type="submit">Enter</button>
      </form>
    </div>
  );
}

// ── Upload form ───────────────────────────────────────────────────────────────

function UploadForm({ onUploaded }) {
  const { user } = useAuth();
  const [file, setFile]             = useState(null);
  const [title, setTitle]           = useState('');
  const [bpm, setBpm]               = useState('');
  const [key, setKey]               = useState('');
  const [instruments, setInstruments] = useState('');
  const [genre, setGenre]           = useState('');
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');
  const [preview, setPreview]       = useState(null);

  const handleFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return setError('Select a video file');
    setError('');
    setLoading(true);
    const fd = new FormData();
    fd.append('video', file);
    fd.append('title', title);
    fd.append('bpm', bpm);
    fd.append('key', key);
    fd.append('instruments', instruments);
    fd.append('genre', genre);
    if (user) fd.append('authorId', user.id);
    try {
      const res  = await fetch(`${API}/posts`, { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      onUploaded(data);
      setFile(null); setTitle(''); setBpm(''); setKey('');
      setInstruments(''); setGenre(''); setPreview(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="upload-form" onSubmit={handleSubmit}>
      <h2>Upload a Loop</h2>
      {error && <div className="error">{error}</div>}

      <label>Video (≤200 MB)
        <input type="file" accept="video/*" onChange={handleFile} required />
      </label>
      {preview && <video className="preview" src={preview} controls muted />}

      <label>Title
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="My loop" />
      </label>

      <div className="row">
        <label>BPM
          <input type="number" value={bpm} onChange={e => setBpm(e.target.value)}
            placeholder="120" min="20" max="400" required />
        </label>
        <label>Key
          <select value={key} onChange={e => setKey(e.target.value)} required>
            <option value="">— key —</option>
            {KEYS.map(k => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label>Genre
          <select value={genre} onChange={e => setGenre(e.target.value)} required>
            <option value="">— genre —</option>
            {GENRES.map(g => <option key={g}>{g}</option>)}
          </select>
        </label>
      </div>

      <label>Instruments (comma-separated)
        <input value={instruments} onChange={e => setInstruments(e.target.value)}
          placeholder="guitar, bass, drums" />
      </label>

      <button type="submit" disabled={loading}>
        {loading ? 'Uploading…' : 'Post Loop'}
      </button>
    </form>
  );
}

// ── Metadata badge ────────────────────────────────────────────────────────────

function MetadataBadge({ meta }) {
  return (
    <div className="metadata">
      <span className="badge bpm">{meta.bpm} BPM</span>
      <span className="badge key">{meta.key}</span>
      <span className="badge genre">{meta.genre}</span>
      {meta.instruments.map(i => <span key={i} className="badge instrument">{i}</span>)}
    </div>
  );
}

// ── Follow button ─────────────────────────────────────────────────────────────

function FollowButton({ targetUserId }) {
  const { user } = useAuth();
  const [state, setState] = useState({ following: false, followerCount: 0, loaded: false });

  useEffect(() => {
    if (!user || !targetUserId || user.id === targetUserId) return;
    fetch(`${API}/follows/status?followerId=${user.id}&followeeId=${targetUserId}`)
      .then(r => r.json())
      .then(d => setState({ following: d.following, followerCount: d.followerCount, loaded: true }));
  }, [user, targetUserId]);

  if (!user || !targetUserId || user.id === targetUserId) return null;
  if (!state.loaded) return null;

  const toggle = async () => {
    const method = state.following ? 'DELETE' : 'POST';
    const res = await fetch(`${API}/follows`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ followerId: user.id, followeeId: targetUserId }),
    });
    const data = await res.json();
    setState({ following: data.following, followerCount: data.followerCount, loaded: true });
  };

  return (
    <button className={`follow-btn${state.following ? ' following' : ''}`} onClick={toggle}>
      {state.following ? 'Following' : 'Follow'}
    </button>
  );
}

// ── Like button ───────────────────────────────────────────────────────────────

function LikeButton({ postId }) {
  const { user } = useAuth();
  const [state, setState] = useState({ liked: false, likeCount: 0 });

  useEffect(() => {
    const qs = user ? `?userId=${user.id}` : '';
    fetch(`${API}/posts/${postId}/likes${qs}`)
      .then(r => r.json())
      .then(d => setState({ liked: d.liked, likeCount: d.likeCount }));
  }, [postId, user]);

  const toggle = async () => {
    if (!user) return;
    const method = state.liked ? 'DELETE' : 'POST';
    const res = await fetch(`${API}/posts/${postId}/likes`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id }),
    });
    const data = await res.json();
    setState({ liked: data.liked, likeCount: data.likeCount });
  };

  return (
    <button className={`social-btn like-btn${state.liked ? ' active' : ''}`} onClick={toggle}>
      ♥ {state.likeCount}
    </button>
  );
}

// ── Comments ──────────────────────────────────────────────────────────────────

function Comments({ postId }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [text, setText]         = useState('');
  const [open, setOpen]         = useState(false);

  const load = () =>
    fetch(`${API}/posts/${postId}/comments`)
      .then(r => r.json())
      .then(setComments);

  useEffect(() => { if (open) load(); }, [open, postId]);

  const submit = async (e) => {
    e.preventDefault();
    if (!user || !text.trim()) return;
    const res = await fetch(`${API}/posts/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, text }),
    });
    if (res.ok) {
      const c = await res.json();
      setComments(prev => [...prev, c]);
      setText('');
    }
  };

  const del = async (id) => {
    if (!user) return;
    await fetch(`${API}/comments/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id }),
    });
    setComments(prev => prev.filter(c => c.id !== id));
  };

  return (
    <div className="comments-section">
      <button className="social-btn comment-toggle" onClick={() => setOpen(o => !o)}>
        💬 {open ? 'Hide' : 'Comments'}
      </button>
      {open && (
        <div className="comments-body">
          {comments.length === 0 && <p className="no-comments">No comments yet.</p>}
          {comments.map(c => (
            <div key={c.id} className="comment">
              <span className="comment-author">{c.username}</span>
              <span className="comment-text">{c.text}</span>
              {user && user.id === c.userId && (
                <button className="del-comment" onClick={() => del(c.id)}>×</button>
              )}
            </div>
          ))}
          {user && (
            <form className="comment-form" onSubmit={submit}>
              <input
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="Add a comment…"
              />
              <button type="submit">Post</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

// ── Side-by-side player ───────────────────────────────────────────────────────

function SideBySidePlayer({ originalSrc, collabSrc, onClose }) {
  const origRef  = useRef(null);
  const collabRef = useRef(null);
  const [playing, setPlaying] = useState(false);

  const syncPlay = () => {
    const o = origRef.current;
    const c = collabRef.current;
    if (!o || !c) return;
    // Seek collab to match original time before playing
    c.currentTime = o.currentTime;
    Promise.all([o.play(), c.play()]).catch(() => {});
    setPlaying(true);
  };

  const syncPause = () => {
    origRef.current?.pause();
    collabRef.current?.pause();
    setPlaying(false);
  };

  const toggle = () => playing ? syncPause() : syncPlay();

  // Keep collab in sync if original drifts > 200ms
  const handleTimeUpdate = () => {
    const o = origRef.current;
    const c = collabRef.current;
    if (!o || !c || o.paused) return;
    if (Math.abs(o.currentTime - c.currentTime) > 0.2) {
      c.currentTime = o.currentTime;
    }
  };

  return (
    <div className="sbs-overlay">
      <button className="sbs-close" onClick={onClose}>✕</button>
      <div className="sbs-videos">
        <div className="sbs-panel">
          <span className="sbs-label">Original</span>
          <video
            ref={origRef}
            src={originalSrc}
            playsInline
            loop
            onTimeUpdate={handleTimeUpdate}
            onEnded={syncPause}
          />
        </div>
        <div className="sbs-panel">
          <span className="sbs-label">Collab</span>
          <video ref={collabRef} src={collabSrc} playsInline loop muted={false} />
        </div>
      </div>
      <button className="sbs-play-btn" onClick={toggle}>
        {playing ? '⏸' : '▶'}
      </button>
    </div>
  );
}

// ── Collab recorder ───────────────────────────────────────────────────────────

function CollabRecorder({ post, onClose, onUploaded }) {
  const { user } = useAuth();
  const origRef     = useRef(null);
  const previewRef  = useRef(null);
  const mediaRef    = useRef(null);  // MediaRecorder
  const chunksRef   = useRef([]);
  const streamRef   = useRef(null);

  const [phase, setPhase]     = useState('idle'); // idle | countdown | recording | preview | uploading
  const [blob, setBlob]       = useState(null);
  const [error, setError]     = useState('');
  const [countdown, setCountdown] = useState(3);

  // Set up webcam preview on mount
  useEffect(() => {
    let stream;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        streamRef.current = stream;
        if (previewRef.current) {
          previewRef.current.srcObject = stream;
          previewRef.current.muted = true;
          previewRef.current.play().catch(() => {});
        }
      } catch (e) {
        setError('Camera/mic access denied: ' + e.message);
      }
    })();
    return () => { stream?.getTracks().forEach(t => t.stop()); };
  }, []);

  const startCountdown = () => {
    setPhase('countdown');
    setCountdown(3);
    let c = 3;
    const iv = setInterval(() => {
      c--;
      setCountdown(c);
      if (c <= 0) {
        clearInterval(iv);
        startRecording();
      }
    }, 1000);
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream) return setError('No camera stream');
    chunksRef.current = [];
    const mr = new MediaRecorder(stream, { mimeType: getSupportedMimeType() });
    mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    mr.onstop = () => {
      const b = new Blob(chunksRef.current, { type: mr.mimeType });
      setBlob(b);
      setPhase('preview');
    };
    mediaRef.current = mr;
    mr.start(250);
    origRef.current?.play().catch(() => {});
    setPhase('recording');
  };

  const stopRecording = () => {
    mediaRef.current?.stop();
    origRef.current?.pause();
    origRef.current && (origRef.current.currentTime = 0);
  };

  const upload = async () => {
    if (!blob) return;
    setPhase('uploading');
    const ext = blob.type.includes('webm') ? 'webm' : 'mp4';
    const fd = new FormData();
    fd.append('video', blob, `collab.${ext}`);
    if (user) fd.append('authorId', user.id);
    try {
      const res  = await fetch(`${BASE_URL}/api/posts/${post.id}/collabs`, { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      onUploaded(data);
    } catch (e) {
      setError(e.message);
      setPhase('preview');
    }
  };

  const originalSrc = `${BASE_URL}/uploads/${post.videoFile}`;

  return (
    <div className="collab-recorder-overlay">
      <button className="sbs-close" onClick={onClose}>✕</button>
      <h3>Record Collab — {post.title}</h3>
      {error && <div className="error">{error}</div>}

      <div className="sbs-videos">
        <div className="sbs-panel">
          <span className="sbs-label">Original</span>
          <video ref={origRef} src={originalSrc} playsInline loop />
        </div>
        <div className="sbs-panel">
          <span className="sbs-label">{phase === 'preview' ? 'Your take' : 'Your camera'}</span>
          {phase === 'preview' && blob ? (
            <video src={URL.createObjectURL(blob)} controls playsInline />
          ) : (
            <video ref={previewRef} playsInline muted autoPlay />
          )}
        </div>
      </div>

      {phase === 'countdown' && (
        <div className="countdown">{countdown}</div>
      )}

      <div className="collab-controls">
        {phase === 'idle' && (
          <button className="rec-btn" onClick={startCountdown} disabled={!!error}>
            ● Record
          </button>
        )}
        {phase === 'recording' && (
          <button className="rec-btn stop" onClick={stopRecording}>■ Stop</button>
        )}
        {phase === 'preview' && (
          <>
            <button onClick={() => { setPhase('idle'); setBlob(null); origRef.current && (origRef.current.currentTime = 0); }}>
              Retake
            </button>
            <button className="rec-btn" onClick={upload}>Upload Collab</button>
          </>
        )}
        {phase === 'uploading' && <span>Uploading…</span>}
      </div>
    </div>
  );
}

function getSupportedMimeType() {
  const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  return types.find(t => MediaRecorder.isTypeSupported(t)) || '';
}

// ── Collab list ───────────────────────────────────────────────────────────────

function CollabList({ post }) {
  const [collabs, setCollabs]   = useState([]);
  const [open, setOpen]         = useState(false);
  const [recording, setRecording] = useState(false);
  const [viewing, setViewing]   = useState(null); // collab object

  const load = () =>
    fetch(`${BASE_URL}/api/posts/${post.id}/collabs`)
      .then(r => r.json())
      .then(setCollabs);

  useEffect(() => { if (open) load(); }, [open, post.id]);

  const handleUploaded = (collab) => {
    setRecording(false);
    setCollabs(prev => [collab, ...prev]);
    setOpen(true);
  };

  const originalSrc = `${BASE_URL}/uploads/${post.videoFile}`;

  return (
    <>
      {recording && (
        <CollabRecorder
          post={post}
          onClose={() => setRecording(false)}
          onUploaded={handleUploaded}
        />
      )}
      {viewing && (
        <SideBySidePlayer
          originalSrc={originalSrc}
          collabSrc={`${BASE_URL}/uploads/${viewing.videoFile}`}
          onClose={() => setViewing(null)}
        />
      )}
      <div className="collab-section">
        <div className="collab-header-row">
          <button className="social-btn" onClick={() => setOpen(o => !o)}>
            🎸 {collabs.length > 0 ? collabs.length : ''} Collabs
          </button>
          <button className="social-btn rec-trigger" onClick={() => setRecording(true)}>
            + Collab
          </button>
        </div>
        {open && (
          <div className="collab-list">
            {collabs.length === 0 && <p className="no-comments">No collabs yet.</p>}
            {collabs.map(c => (
              <div key={c.id} className="collab-item" onClick={() => setViewing(c)}>
                <span>▶ {c.authorUsername || 'Anonymous'}</span>
                <span className="ts">{new Date(c.createdAt).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// ── Notifications ─────────────────────────────────────────────────────────────

function NotificationBell() {
  const { user } = useAuth();
  const [notifs, setNotifs] = useState([]);
  const [open, setOpen]     = useState(false);

  const load = () => {
    if (!user) return;
    fetch(`${API}/users/${user.id}/notifications`)
      .then(r => r.json()).then(setNotifs).catch(() => {});
  };

  useEffect(() => { load(); }, [user]);

  const unread = notifs.filter(n => !n.read).length;

  const markRead = async () => {
    if (!user) return;
    await fetch(`${API}/users/${user.id}/notifications/read`, { method: 'POST' });
    setNotifs(prev => prev.map(n => ({ ...n, read: true })));
  };

  const toggleOpen = () => {
    if (!open) { load(); markRead(); }
    setOpen(o => !o);
  };

  const label = (n) => {
    const who = n.fromUsername || 'Someone';
    if (n.type === 'new_follower') return `${who} followed you`;
    if (n.type === 'post_liked')   return `${who} liked your post`;
    if (n.type === 'new_collab')   return `${who} added a collab`;
    return n.type;
  };

  if (!user) return null;

  return (
    <div className="notif-bell">
      <button className="notif-btn" onClick={toggleOpen}>
        🔔{unread > 0 && <span className="notif-badge">{unread}</span>}
      </button>
      {open && (
        <div className="notif-dropdown">
          {notifs.length === 0 && <div className="notif-empty">No notifications</div>}
          {notifs.map(n => (
            <div key={n.id} className={`notif-item${n.read ? '' : ' unread'}`}>
              <span>{label(n)}</span>
              <span className="notif-ts">{new Date(n.createdAt).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Explore / Search ──────────────────────────────────────────────────────────

function ExplorePage({ onAuthorClick }) {
  const [q, setQ]           = useState('');
  const [genre, setGenre]   = useState('');
  const [key, setKey]       = useState('');
  const [bpmMin, setBpmMin] = useState('');
  const [bpmMax, setBpmMax] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const search = async (e) => {
    e?.preventDefault();
    setLoading(true);
    const qs = new URLSearchParams({ q, genre, key, bpmMin, bpmMax }).toString();
    const data = await fetch(`${API}/search?${qs}`).then(r => r.json()).catch(() => ({ posts: [], users: [] }));
    setResults(data);
    setLoading(false);
  };

  return (
    <div className="explore-page">
      <form className="explore-form" onSubmit={search}>
        <input
          className="explore-search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search loops, users, genres…"
          autoFocus
        />
        <div className="explore-filters">
          <select value={genre} onChange={e => setGenre(e.target.value)}>
            <option value="">All genres</option>
            {GENRES.map(g => <option key={g}>{g}</option>)}
          </select>
          <select value={key} onChange={e => setKey(e.target.value)}>
            <option value="">All keys</option>
            {KEYS.map(k => <option key={k}>{k}</option>)}
          </select>
          <input type="number" value={bpmMin} onChange={e => setBpmMin(e.target.value)} placeholder="BPM min" min="20" max="400" />
          <input type="number" value={bpmMax} onChange={e => setBpmMax(e.target.value)} placeholder="BPM max" min="20" max="400" />
          <button type="submit">Search</button>
        </div>
      </form>

      {loading && <div className="explore-loading">Searching…</div>}

      {results && (
        <div className="explore-results">
          {results.users && results.users.length > 0 && (
            <section>
              <h3 className="explore-section-title">Users</h3>
              {results.users.map(u => (
                <div key={u.id} className="explore-user-row" onClick={() => onAuthorClick(u.id)}>
                  <span className="explore-avatar">{u.username[0].toUpperCase()}</span>
                  <span>@{u.username}</span>
                </div>
              ))}
            </section>
          )}

          <section>
            <h3 className="explore-section-title">Loops ({results.posts.length})</h3>
            {results.posts.length === 0 && <p className="explore-empty">No results</p>}
            {results.posts.map(p => (
              <div key={p.id} className="explore-post-row">
                <div className="explore-post-info">
                  <span className="explore-post-title">{p.title}</span>
                  {p.authorUsername && (
                    <button className="explore-author-link" onClick={() => onAuthorClick(p.authorId)}>
                      @{p.authorUsername}
                    </button>
                  )}
                </div>
                <MetadataBadge meta={p.metadata || {}} />
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}

// ── Feed filter bar ───────────────────────────────────────────────────────────

function FeedFilterBar({ filters, onChange }) {
  return (
    <div className="feed-filter-bar">
      <select value={filters.genre} onChange={e => onChange({ ...filters, genre: e.target.value })}>
        <option value="">All genres</option>
        {GENRES.map(g => <option key={g}>{g}</option>)}
      </select>
      <select value={filters.key} onChange={e => onChange({ ...filters, key: e.target.value })}>
        <option value="">All keys</option>
        {KEYS.map(k => <option key={k}>{k}</option>)}
      </select>
      <input
        type="number" placeholder="BPM min" min="20" max="400"
        value={filters.bpmMin}
        onChange={e => onChange({ ...filters, bpmMin: e.target.value })}
      />
      <input
        type="number" placeholder="BPM max" min="20" max="400"
        value={filters.bpmMax}
        onChange={e => onChange({ ...filters, bpmMax: e.target.value })}
      />
      {(filters.genre || filters.key || filters.bpmMin || filters.bpmMax) && (
        <button className="filter-clear" onClick={() => onChange({ genre: '', key: '', bpmMin: '', bpmMax: '' })}>✕</button>
      )}
    </div>
  );
}

// ── Post card (TikTok-style, full viewport, snap-scroll) ─────────────────────

function PostCard({ post, onAuthorClick }) {
  const videoRef    = useRef(null);
  const containerRef = useRef(null);
  const [muted, setMuted]   = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const v = videoRef.current;
        if (!v) return;
        if (entry.isIntersecting) {
          v.play().catch(() => {});
          setPaused(false);
        } else {
          v.pause();
          v.currentTime = 0;
          setPaused(true);
        }
      },
      { threshold: 0.7 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const togglePause = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play(); setPaused(false); }
    else          { v.pause(); setPaused(true); }
  };

  const videoSrc = `${BASE_URL}/uploads/${post.videoFile}`;
  const meta = post.metadata || {};

  return (
    <div className="post-card" ref={containerRef}>
      <video
        ref={videoRef}
        className="post-video"
        src={videoSrc}
        loop
        muted={muted}
        playsInline
        preload="metadata"
        onClick={togglePause}
      />

      {paused && <div className="post-pause-icon">▶</div>}

      <div className="post-overlay">
        {/* Top: music metadata tags */}
        <div className="post-metadata">
          {meta.bpm    && <span className="meta-tag">{meta.bpm} BPM</span>}
          {meta.key    && <span className="meta-tag">{meta.key}</span>}
          {meta.genre  && <span className="meta-tag">{meta.genre}</span>}
          {(meta.instruments || []).map(inst => (
            <span key={inst} className="meta-tag meta-instrument">{inst}</span>
          ))}
        </div>

        {/* Bottom-left: user info + title */}
        <div className="post-info-overlay">
          {post.authorId && (
            <div className="post-user">
              <button className="author-link post-username" onClick={() => onAuthorClick(post.authorId)}>
                @{post.authorUsername || post.authorId.slice(0, 8)}
              </button>
              <FollowButton targetUserId={post.authorId} />
            </div>
          )}
          <p className="post-caption">{post.title}</p>
          <button
            className="mute-btn"
            onClick={e => { e.stopPropagation(); setMuted(m => !m); }}
          >
            {muted ? '🔇 Tap to unmute' : '🔊'}
          </button>
        </div>

        {/* Right side: action buttons */}
        <div className="post-actions">
          <LikeButton postId={post.id} />
          <Comments postId={post.id} />
          <CollabList post={post} />
        </div>
      </div>
    </div>
  );
}

// ── TikTok feed ───────────────────────────────────────────────────────────────

function TikTokFeed({ posts, onAuthorClick }) {
  return (
    <div className="tiktok-feed">
      {posts.length === 0 && <p className="empty feed-empty">No loops yet. Upload one!</p>}
      {posts.map(p => (
        <PostCard key={p.id} post={p} onAuthorClick={onAuthorClick} />
      ))}
    </div>
  );
}

// ── Profile view ──────────────────────────────────────────────────────────────

function ProfileView({ userId, onBack }) {
  const { user: me } = useAuth();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts]     = useState([]);

  useEffect(() => {
    fetch(`${API}/users/${userId}`).then(r => r.json()).then(p => {
      setProfile(p);
      if (p.postIds && p.postIds.length > 0) {
        fetch(`${API}/posts`).then(r => r.json()).then(all => {
          setPosts(all.filter(post => p.postIds.includes(post.id)));
        });
      }
    });
  }, [userId]);

  if (!profile) return <div className="profile-loading">Loading…</div>;

  return (
    <div className="profile-view">
      <div className="profile-header-section">
      <button className="back-btn" onClick={onBack}>← Back</button>
      <div className="profile-header">
        <div className="profile-avatar">{profile.username[0].toUpperCase()}</div>
        <div>
          <h2>@{profile.username}</h2>
          <div className="profile-stats">
            <span><strong>{profile.followerCount}</strong> followers</span>
            <span><strong>{profile.followingCount}</strong> following</span>
            <span><strong>{posts.length}</strong> posts</span>
          </div>
          {me && me.id !== userId && <FollowButton targetUserId={userId} />}
        </div>
      </div>
      </div>
      <TikTokFeed
        posts={posts.map(p => ({ ...p, authorUsername: profile.username }))}
        onAuthorClick={() => {}}
      />
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────

function MainApp() {
  const { user, logout } = useAuth();
  const [posts, setPosts]         = useState([]);
  const [view, setView]           = useState('feed'); // 'feed' | 'upload' | 'profile' | 'explore'
  const [profileId, setProfileId] = useState(null);
  const [filters, setFilters]     = useState({ genre: '', key: '', bpmMin: '', bpmMax: '' });

  const fetchPosts = async () => {
    const res  = await fetch(`${API}/posts`);
    const data = await res.json();
    setPosts(data);
  };

  useEffect(() => { fetchPosts(); }, []);

  const handleUploaded = (post) => {
    setPosts(prev => [post, ...prev]);
    setView('feed');
  };

  const openProfile = (userId) => {
    setProfileId(userId);
    setView('profile');
  };

  const filteredPosts = posts.filter(p => {
    const m = p.metadata || {};
    if (filters.genre && m.genre !== filters.genre) return false;
    if (filters.key   && m.key   !== filters.key)   return false;
    if (filters.bpmMin && m.bpm < parseInt(filters.bpmMin, 10)) return false;
    if (filters.bpmMax && m.bpm > parseInt(filters.bpmMax, 10)) return false;
    return true;
  });

  return (
    <div className="app">
      <header>
        <h1>🎵 MusicLoop</h1>
        <nav>
          <button className={view === 'feed' ? 'active' : ''} onClick={() => setView('feed')}>Feed</button>
          <button className={view === 'explore' ? 'active' : ''} onClick={() => setView('explore')}>Explore</button>
          <button className={view === 'upload' ? 'active' : ''} onClick={() => setView('upload')}>+ Upload</button>
          <button onClick={() => { user && openProfile(user.id); }}>@{user?.username}</button>
          <NotificationBell />
          <button onClick={logout} className="logout-btn">Out</button>
        </nav>
      </header>

      <main>
        {view === 'upload' && <UploadForm onUploaded={handleUploaded} />}
        {view === 'profile' && profileId && (
          <ProfileView userId={profileId} onBack={() => setView('feed')} />
        )}
        {view === 'explore' && <ExplorePage onAuthorClick={openProfile} />}
        {view === 'feed' && (
          <div className="feed-wrapper">
            <FeedFilterBar filters={filters} onChange={setFilters} />
            <TikTokFeed posts={filteredPosts} onAuthorClick={openProfile} />
          </div>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}

function AuthGate() {
  const { user } = useAuth();
  return user ? <MainApp /> : <LoginScreen />;
}
