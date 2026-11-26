import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addComment as createComment,
  getPosts,
  setPostLike,
  setPostSave,
  type SocialPost,
} from '@/lib/socialApi';

export function useSocialPosts(options: { mine?: boolean; authorId?: string; query?: string; saved?: boolean; liked?: boolean; postId?: string; mediaType?: 'text' | 'image' | 'video' | 'reel' | 'non-video'; collection?:'posts'|'drafts'|'reposts'; feed?:'discover'|'following'; sort?:'recent'|'popular'|'for-you'; enabled?: boolean } = {}) {
  const { mine, authorId, query, saved, liked, postId, mediaType, collection, feed, sort, enabled = true } = options;
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    if (!enabled) {
      setPosts([]);
      setLoading(false);
      setError(null);
      return [] as SocialPost[];
    }
    setLoading(true);
    setError(null);
    try {
      const result = await getPosts({ mine, authorId, query, saved, liked, postId, mediaType, collection, feed, sort });
      setPosts(result.posts);
      return result.posts;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le flux ne peut pas être chargé.');
      return null;
    } finally {
      setLoading(false);
    }
  }, [mine, authorId, query, saved, liked, postId, mediaType, collection, feed, sort, enabled]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggleLike = useCallback(async (postId: string) => {
    const lock = `like:${postId}`;
    if (inFlight.current.has(lock)) return;
    const post = posts.find((item) => item.id === postId);
    if (!post) return;
    inFlight.current.add(lock);
    const liked = !post.liked;
    setPosts((items) => items.map((item) => item.id === postId ? { ...item, liked, likes: Math.max(0, item.likes + (liked ? 1 : -1)) } : item));
    try {
      const result = await setPostLike(postId, liked);
      setPosts((items) => items.map((item) => item.id === postId ? { ...item, liked: result.liked, likes: result.count } : item));
    } catch (failure) {
      setPosts((items) => items.map((item) => item.id === postId ? { ...item, liked: post.liked, likes: post.likes } : item));
      throw failure;
    } finally { inFlight.current.delete(lock); }
  }, [posts]);

  const toggleSave = useCallback(async (postId: string) => {
    const lock = `save:${postId}`;
    if (inFlight.current.has(lock)) return;
    const post = posts.find((item) => item.id === postId);
    if (!post) return;
    inFlight.current.add(lock);
    const saved = !post.saved;
    setPosts((items) => items.map((item) => item.id === postId ? { ...item, saved, saves: Math.max(0, item.saves + (saved ? 1 : -1)) } : item));
    try {
      const result = await setPostSave(postId, saved);
      setPosts((items) => items.map((item) => item.id === postId ? { ...item, saved: result.saved, saves: result.count } : item));
    } catch (failure) {
      setPosts((items) => items.map((item) => item.id === postId ? { ...item, saved: post.saved, saves: post.saves } : item));
      throw failure;
    } finally { inFlight.current.delete(lock); }
  }, [posts]);

  const comment = useCallback(async (postId: string, content: string) => {
    const lock = `comment:${postId}`;
    if (inFlight.current.has(lock)) return;
    inFlight.current.add(lock);
    try {
      const result = await createComment(postId, content);
      setPosts((items) => items.map((item) => item.id === postId
        ? { ...item, comments: [...item.comments, result.comment].slice(-30), commentsCount: item.commentsCount + 1 }
        : item));
    } finally { inFlight.current.delete(lock); }
  }, []);

  return { posts, setPosts, loading, error, refresh, toggleLike, toggleSave, comment };
}
