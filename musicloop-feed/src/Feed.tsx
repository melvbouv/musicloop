import { useCallback, useEffect, useRef, useState } from 'react';
import type { MusicPost } from './types';
import { generateMockPosts } from './mockData';
import { PostCard } from './PostCard';
import './Feed.css';

const PAGE_SIZE = 5;

export function Feed() {
  const [posts, setPosts] = useState<MusicPost[]>(() => generateMockPosts(PAGE_SIZE));
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(PAGE_SIZE);

  const loadMore = useCallback(() => {
    if (loading) return;
    setLoading(true);
    // Simulate network delay
    setTimeout(() => {
      const next = generateMockPosts(PAGE_SIZE, offsetRef.current);
      offsetRef.current += PAGE_SIZE;
      setPosts(prev => [...prev, ...next]);
      setLoading(false);
    }, 600);
  }, [loading]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      { threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore]);

  return (
    <div className="feed">
      {posts.map(post => (
        <PostCard key={post.id} post={post} />
      ))}
      <div ref={sentinelRef} className="feed-sentinel">
        {loading && <div className="feed-loader">Loading…</div>}
      </div>
    </div>
  );
}
