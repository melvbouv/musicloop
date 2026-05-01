import React, { useState, useEffect, useRef } from 'react';
import './App.css';

const API = '/api';

const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
               'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm'];
const GENRES = ['Hip-Hop', 'Pop', 'Rock', 'Jazz', 'Electronic', 'R&B', 'Classical', 'Country', 'Metal', 'Other'];

function UploadForm({ onUploaded }) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [bpm, setBpm] = useState('');
  const [key, setKey] = useState('');
  const [instruments, setInstruments] = useState('');
  const [genre, setGenre] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);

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
    try {
      const res = await fetch(`${API}/posts`, { method: 'POST', body: fd });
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

      <label>Video (≤60s)
        <input type="file" accept="video/*" onChange={handleFile} required />
      </label>
      {preview && (
        <video className="preview" src={preview} controls muted />
      )}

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

function MetadataBadge({ meta }) {
  return (
    <div className="metadata">
      <span className="badge bpm">{meta.bpm} BPM</span>
      <span className="badge key">{meta.key}</span>
      <span className="badge genre">{meta.genre}</span>
      {meta.instruments.map(i => (
        <span key={i} className="badge instrument">{i}</span>
      ))}
    </div>
  );
}

function PostCard({ post }) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play(); setPlaying(true); }
    else { v.pause(); setPlaying(false); }
  };

  const videoSrc = `http://localhost:4000/uploads/${post.videoFile}`;

  return (
    <div className="post-card">
      <div className="video-wrap" onClick={toggle}>
        <video
          ref={videoRef}
          src={videoSrc}
          loop
          playsInline
          onEnded={() => setPlaying(false)}
        />
        {!playing && <div className="play-overlay">▶</div>}
      </div>
      <div className="post-info">
        <h3>{post.title}</h3>
        <MetadataBadge meta={post.metadata} />
        <p className="ts">{new Date(post.createdAt).toLocaleString()}</p>
      </div>
    </div>
  );
}

export default function App() {
  const [posts, setPosts] = useState([]);
  const [view, setView] = useState('feed'); // 'feed' | 'upload'

  const fetchPosts = async () => {
    const res = await fetch(`${API}/posts`);
    const data = await res.json();
    setPosts(data);
  };

  useEffect(() => { fetchPosts(); }, []);

  const handleUploaded = (post) => {
    setPosts(prev => [post, ...prev]);
    setView('feed');
  };

  return (
    <div className="app">
      <header>
        <h1>🎵 MusicLoop</h1>
        <nav>
          <button className={view === 'feed' ? 'active' : ''} onClick={() => setView('feed')}>Feed</button>
          <button className={view === 'upload' ? 'active' : ''} onClick={() => setView('upload')}>+ Upload</button>
        </nav>
      </header>

      <main>
        {view === 'upload' ? (
          <UploadForm onUploaded={handleUploaded} />
        ) : (
          <div className="feed">
            {posts.length === 0 && <p className="empty">No loops yet. Upload one!</p>}
            {posts.map(p => <PostCard key={p.id} post={p} />)}
          </div>
        )}
      </main>
    </div>
  );
}
