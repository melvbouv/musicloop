import { useEffect, useRef, useState } from 'react';
import type { MusicPost } from './types';
import './PostCard.css';

function formatCount(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return String(n);
}

interface Props {
  post: MusicPost;
}

export function PostCard({ post }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const video = videoRef.current;
        if (!video) return;
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
          video.currentTime = 0;
        }
      },
      { threshold: 0.7 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="post-card" ref={containerRef}>
      <video
        ref={videoRef}
        className="post-video"
        src={post.videoUrl}
        loop
        muted={muted}
        playsInline
        preload="metadata"
        poster={post.thumbnailUrl}
        onClick={() => setMuted(m => !m)}
      />

      <div className="post-overlay">
        <div className="post-metadata">
          <span className="meta-tag">{post.metadata.bpm} BPM</span>
          <span className="meta-tag">{post.metadata.key}</span>
          <span className="meta-tag">{post.metadata.genre}</span>
          {post.metadata.instruments.map(inst => (
            <span key={inst} className="meta-tag meta-instrument">{inst}</span>
          ))}
        </div>

        <div className="post-info">
          <div className="post-user">
            <img className="post-avatar" src={post.avatar} alt={post.username} />
            <span className="post-username">@{post.username}</span>
          </div>
          <p className="post-caption">{post.caption}</p>
          {muted && (
            <div className="mute-hint">Tap video to unmute</div>
          )}
        </div>

        <div className="post-actions">
          <button className="action-btn">
            <span className="action-icon">♥</span>
            <span>{formatCount(post.likes)}</span>
          </button>
          <button className="action-btn">
            <span className="action-icon">💬</span>
            <span>{formatCount(post.comments)}</span>
          </button>
          <button className="action-btn">
            <span className="action-icon">↗</span>
            <span>{formatCount(post.shares)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
