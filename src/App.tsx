import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ArchiveStats,
  PostItem,
  PostMedia,
  TagSummary,
} from '../shared/types.ts';
import { AdminLoginModal } from './components/AdminLoginModal.tsx';
import { AmbientBackground } from './components/AmbientBackground.tsx';
import { ComposerCard } from './components/ComposerCard.tsx';
import { FeedCard } from './components/FeedCard.tsx';
import { FeedSkeletonList } from './components/FeedCardSkeleton.tsx';
import { AlertIcon, CheckIcon, CloseIcon, EditIcon, InboxIcon, InfoIcon } from './components/Icons.tsx';
import { ImageLightbox } from './components/ImageLightbox.tsx';
import { LeftFloatingRail, type FeedTab } from './components/LeftFloatingRail.tsx';
import { MobileTopBar } from './components/MobileTopBar.tsx';
import { PostDetailModal } from './components/PostDetailModal.tsx';
import { RightTagSidebar } from './components/RightTagSidebar.tsx';
import { SearchHeader } from './components/SearchHeader.tsx';
import { useBookmarks } from './hooks/useBookmarks.ts';
import { useModal } from './hooks/useModal.ts';
import { useTheme } from './hooks/useTheme.ts';
import { useToast } from './hooks/useToast.ts';
import {
  deletePost,
  fetchAuthMe,
  fetchConfig,
  fetchFeed,
  fetchPostDetail,
  fetchTags,
  logoutAdmin,
  recordPostView,
  togglePinPost,
} from './services/api.ts';

const EMPTY_STATS: ArchiveStats = {
  totalCount: 0,
  noteCount: 0,
  newsCount: 0,
  totalViews: 0,
  tagCount: 0,
};

function readInitialRoute(): {
  tab: FeedTab;
  tag: string | null;
  q: string;
  detailId: string | null;
  openAdmin: boolean;
} {
  if (typeof window === 'undefined') {
    return { tab: 'all', tag: null, q: '', detailId: null, openAdmin: false };
  }
  const url = new URL(window.location.href);
  const path = url.pathname;
  const detailMatch = path.match(/^\/p\/([^/]+)$/);
  const typeParam = url.searchParams.get('type');
  const tab: FeedTab =
    typeParam === 'note' || typeParam === 'news' ? typeParam : 'all';

  return {
    tab,
    tag: url.searchParams.get('tag'),
    q: url.searchParams.get('q') ?? '',
    detailId: detailMatch ? decodeURIComponent(detailMatch[1]) : null,
    openAdmin: path === '/admin',
  };
}

export function App() {
  const initial = useMemo(() => readInitialRoute(), []);
  const { isDark, toggleTheme } = useTheme();
  const { bookmarkedIds, isBookmarked, toggleBookmark, bookmarkCount } = useBookmarks();
  const { toastMessage, toastVariant, toastDurationMs, toastKey, showToast } = useToast();

  const [siteOrigin, setSiteOrigin] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : 'https://feedlog.yunyun.page'
  );
  const [mediaOrigin, setMediaOrigin] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(initial.openAdmin);

  const [activeTab, setActiveTab] = useState<FeedTab>(initial.tab);
  const [selectedTag, setSelectedTag] = useState<string | null>(initial.tag);
  const [queryInput, setQueryInput] = useState(initial.q);
  const [debouncedQuery, setDebouncedQuery] = useState(initial.q);

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [stats, setStats] = useState<ArchiveStats>(EMPTY_STATS);
  const [tags, setTags] = useState<TagSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [detailPost, setDetailPost] = useState<PostItem | null>(null);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const editModalRef = useModal<HTMLDivElement>(Boolean(editingPost));
  const [deleteTarget, setDeleteTarget] = useState<PostItem | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);
  const deleteModalRef = useModal<HTMLDivElement>(Boolean(deleteTarget));
  const [bookmarkPosts, setBookmarkPosts] = useState<PostItem[]>([]);
  const [loadingBookmarks, setLoadingBookmarks] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    mediaList: PostMedia[];
    index: number;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryInput);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    if (!editingPost) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingPost(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingPost]);

  useEffect(() => {
    if (!deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeleteTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteTarget]);

  // 저장함 탭: 로드된 피드가 아닌, 북마크 ID 전체를 상세로 불러온다 (M6)
  const bookmarkKey = bookmarkedIds.join(',');
  useEffect(() => {
    if (activeTab !== 'bookmarks') return;
    const ids = bookmarkKey ? bookmarkKey.split(',') : [];
    if (ids.length === 0) {
      setBookmarkPosts([]);
      return;
    }
    let cancelled = false;
    setLoadingBookmarks(true);
    void (async () => {
      const results = await Promise.allSettled(ids.map((id) => fetchPostDetail(id)));
      if (cancelled) return;
      const items = results
        .filter((r): r is PromiseFulfilledResult<{ item: PostItem }> => r.status === 'fulfilled')
        .map((r) => r.value.item);
      setBookmarkPosts(items);
      setLoadingBookmarks(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, bookmarkKey]);

  useEffect(() => {
    void (async () => {
      try {
        const [cfg, auth] = await Promise.all([fetchConfig(), fetchAuthMe()]);
        setSiteOrigin(cfg.siteOrigin);
        setMediaOrigin(cfg.mediaOrigin);
        setIsAdmin(auth.isAdmin);
        if (initial.openAdmin && auth.isAdmin) {
          setShowLoginModal(false);
        }
      } catch {
        // ignore bootstrap error
      }
    })();
  }, [initial.openAdmin]);

  const refreshTags = useCallback(async () => {
    try {
      const data = await fetchTags();
      setTags(data.tags);
      setStats(data.stats);
    } catch {
      // ignore
    }
  }, []);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setFeedError(null);
    try {
      const apiType = activeTab === 'note' || activeTab === 'news' ? activeTab : 'all';
      const [feedData, tagData] = await Promise.all([
        fetchFeed({
          type: apiType,
          tag: selectedTag,
          q: debouncedQuery,
        }),
        fetchTags(),
      ]);
      setPosts(feedData.items);
      setNextCursor(feedData.nextCursor);
      setStats(tagData.stats);
      setTags(tagData.tags);
    } catch (err) {
      const message = err instanceof Error ? err.message : '피드를 불러오지 못했습니다.';
      setFeedError(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedTag, debouncedQuery, showToast]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  // Sync URL query params when browsing feed
  useEffect(() => {
    if (detailPost) return;
    const url = new URL(window.location.href);
    if (url.pathname.startsWith('/p/')) return;
    if (url.pathname === '/admin') {
      url.pathname = '/';
    }
    if (activeTab === 'note' || activeTab === 'news') {
      url.searchParams.set('type', activeTab);
    } else {
      url.searchParams.delete('type');
    }
    if (selectedTag) {
      url.searchParams.set('tag', selectedTag);
    } else {
      url.searchParams.delete('tag');
    }
    if (debouncedQuery.trim()) {
      url.searchParams.set('q', debouncedQuery.trim());
    } else {
      url.searchParams.delete('q');
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  }, [activeTab, selectedTag, debouncedQuery, detailPost]);

  const handleTrackView = useCallback(
    (id: string) => {
      void (async () => {
        const nextViews = await recordPostView(id);
        if (nextViews === null) return;
        setPosts((prev) =>
          prev.map((p) => (p.id === id ? { ...p, viewCount: nextViews } : p))
        );
        setDetailPost((prev) =>
          prev && prev.id === id ? { ...prev, viewCount: nextViews } : prev
        );
        void refreshTags();
      })();
    },
    [refreshTags]
  );

  // Handle initial /p/:id permalink
  useEffect(() => {
    if (!initial.detailId) return;
    void (async () => {
      try {
        const { item } = await fetchPostDetail(initial.detailId!);
        setDetailPost(item);
        handleTrackView(item.id);
      } catch {
        showToast('요청한 포스트를 찾을 수 없습니다.', 'error');
      }
    })();
  }, [initial.detailId, handleTrackView, showToast]);

  const handleOpenDetail = (post: PostItem) => {
    setDetailPost(post);
    handleTrackView(post.id);
    window.history.pushState(null, '', `/p/${post.id}`);
  };

  const handleCloseDetail = () => {
    setDetailPost(null);
    const url = new URL(window.location.href);
    url.pathname = '/';
    window.history.pushState(null, '', `${url.pathname}${url.search}`);
  };

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const apiType = activeTab === 'note' || activeTab === 'news' ? activeTab : 'all';
      const res = await fetchFeed({
        type: apiType,
        tag: selectedTag,
        q: debouncedQuery,
        cursor: nextCursor,
      });
      setPosts((prev) => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '추가 로드 실패', 'error');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleAdminAction = async () => {
    if (isAdmin) {
      try {
        await logoutAdmin();
        setIsAdmin(false);
        setEditingPost(null);
        showToast('어드민에서 로그아웃했습니다.', 'success');
      } catch {
        showToast('로그아웃 중 오류가 발생했습니다.', 'error');
      }
    } else {
      setShowLoginModal(true);
    }
  };

  const handleShare = async (post: PostItem) => {
    const shareUrl = `${siteOrigin}/p/${post.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('퍼머링크를 복사했습니다.', 'success');
    } catch {
      showToast(shareUrl);
    }
  };

  const handleToggleBookmark = (id: string) => {
    const added = toggleBookmark(id);
    showToast(added ? '저장함에 추가했습니다.' : '저장함에서 제거했습니다.', 'success');
  };

  const handleTogglePin = async (post: PostItem) => {
    try {
      const { item } = await togglePinPost(post.id);
      showToast(item.isPinned ? '상단에 고정했습니다.' : '고정을 해제했습니다.', 'success');
      await loadFeed();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '고정 변경 실패', 'error');
    }
  };

  const handleDeletePost = (post: PostItem) => {
    setDeleteTarget(post);
  };

  const confirmDeletePost = async () => {
    if (!deleteTarget || deletingPost) return;
    const post = deleteTarget;
    setDeletingPost(true);
    try {
      await deletePost(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      setBookmarkPosts((prev) => prev.filter((p) => p.id !== post.id));
      setDeleteTarget(null);
      if (detailPost?.id === post.id) {
        handleCloseDetail();
      }
      await refreshTags();
      showToast('포스트를 삭제했습니다.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '삭제 실패', 'error');
    } finally {
      setDeletingPost(false);
    }
  };

  const handleResetAll = () => {
    setActiveTab('all');
    setSelectedTag(null);
    setQueryInput('');
    setDebouncedQuery('');
    if (detailPost) handleCloseDetail();
  };

  const focusComposer = () => {
    const container = document.getElementById('composer');
    if (!container) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    const textarea = container.querySelector('textarea');
    window.setTimeout(() => textarea?.focus(), reducedMotion ? 0 : 320);
  };

  const displayedPosts = useMemo(() => {
    if (activeTab === 'bookmarks') {
      return bookmarkPosts.filter((p) => bookmarkedIds.includes(p.id));
    }
    return posts;
  }, [activeTab, posts, bookmarkPosts, bookmarkedIds]);

  const selectedTagName = useMemo(() => {
    if (!selectedTag) return null;
    return tags.find((t) => t.slug === selectedTag)?.name ?? selectedTag;
  }, [selectedTag, tags]);

  return (
    <>
      <a href="#main-feed" className="skip-link">
        본문으로 건너뛰기
      </a>
      <AmbientBackground />

      <div className="app-shell">
        <div className="feed-layout">
        <LeftFloatingRail
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          stats={stats}
          bookmarkCount={bookmarkCount}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          isAdmin={isAdmin}
          onAdminAction={() => void handleAdminAction()}
          onResetAll={handleResetAll}
        />

        <main className="center-feed-col" id="main-feed" tabIndex={-1}>
          <MobileTopBar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            tags={tags}
            selectedTag={selectedTag}
            onSelectTag={setSelectedTag}
            stats={stats}
            bookmarkCount={bookmarkCount}
            isDark={isDark}
            onToggleTheme={toggleTheme}
            isAdmin={isAdmin}
            onAdminAction={() => void handleAdminAction()}
            onResetAll={handleResetAll}
          />

          <SearchHeader
            query={queryInput}
            onChangeQuery={setQueryInput}
            selectedTagName={selectedTagName}
            onClearTag={() => setSelectedTag(null)}
          />

          {isAdmin && (
            <ComposerCard
              existingTags={tags}
              mediaOrigin={mediaOrigin}
              onNotify={showToast}
              onSaved={() => {
                showToast('새 피드를 게시했습니다.', 'success');
                void loadFeed();
              }}
            />
          )}

          {loading || (activeTab === 'bookmarks' && loadingBookmarks) ? (
            <>
              <div className="sr-only" role="status">
                피드를 불러오는 중입니다.
              </div>
              <FeedSkeletonList count={3} />
            </>
          ) : feedError && displayedPosts.length === 0 ? (
            <div className="glass-panel state-card">
              <div className="state-icon state-icon--danger">
                <AlertIcon />
              </div>
              <div className="state-title">피드를 불러오지 못했습니다</div>
              <div className="state-desc">{feedError}</div>
              <button type="button" className="glass-btn-primary" onClick={() => void loadFeed()}>
                다시 시도
              </button>
            </div>
          ) : displayedPosts.length === 0 ? (
            <div className="glass-panel state-card">
              <div className="state-icon state-icon--muted">
                <InboxIcon />
              </div>
              <div className="state-title">
                {activeTab === 'bookmarks'
                  ? '저장한 피드가 아직 없습니다.'
                  : '표시할 피드가 없습니다.'}
              </div>
              <div className="state-desc">
                {selectedTag || debouncedQuery
                  ? '검색어나 태그 필터를 해제해 보세요.'
                  : isAdmin
                    ? '위 컴포저에서 첫 번째 Note 또는 News를 올려보세요.'
                    : '아직 등록된 기록이 없습니다.'}
              </div>
              {(selectedTag || debouncedQuery || activeTab === 'bookmarks') && (
                <button type="button" className="glass-btn" onClick={handleResetAll}>
                  전체 피드 보기
                </button>
              )}
            </div>
          ) : (
            <div className="feed-list">
              {displayedPosts.map((post) => (
                <FeedCard
                  key={post.id}
                  post={post}
                  mediaOrigin={mediaOrigin}
                  selectedTag={selectedTag}
                  query={debouncedQuery}
                  isBookmarked={isBookmarked(post.id)}
                  isAdmin={isAdmin}
                  onOpenDetail={handleOpenDetail}
                  onSelectTag={(slug) =>
                    setSelectedTag((prev) => (prev === slug ? null : slug))
                  }
                  onToggleBookmark={handleToggleBookmark}
                  onShare={(item) => void handleShare(item)}
                  onTrackView={handleTrackView}
                  onOpenMedia={(item, mediaList, idx) => {
                    handleTrackView(item.id);
                    setLightboxState({ mediaList, index: idx });
                  }}
                  onEdit={(item) => setEditingPost(item)}
                  onTogglePin={(item) => void handleTogglePin(item)}
                  onDelete={(item) => void handleDeletePost(item)}
                />
              ))}

              {nextCursor && activeTab !== 'bookmarks' && (
                <button
                  type="button"
                  className="glass-btn feed-load-more"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                >
                  {loadingMore ? '불러오는 중...' : '이전 피드 더 보기'}
                </button>
              )}
            </div>
          )}
        </main>

        <RightTagSidebar
          tags={tags}
          stats={stats}
          selectedTag={selectedTag}
          onSelectTag={setSelectedTag}
        />
      </div>

      {isAdmin && !detailPost && !editingPost && !deleteTarget && !showLoginModal && (
        <button
          type="button"
          className="admin-fab"
          onClick={focusComposer}
          aria-label="새 글 작성"
        >
          <EditIcon width={20} height={20} />
        </button>
      )}

      {detailPost && (
        <PostDetailModal
          post={detailPost}
          mediaOrigin={mediaOrigin}
          isBookmarked={isBookmarked(detailPost.id)}
          suspended={Boolean(lightboxState)}
          onClose={handleCloseDetail}
          onSelectTag={(slug) => setSelectedTag(slug)}
          onToggleBookmark={handleToggleBookmark}
          onShare={(item) => void handleShare(item)}
          onOpenMedia={(item, mediaList, idx) => {
            handleTrackView(item.id);
            setLightboxState({ mediaList, index: idx });
          }}
        />
      )}

      {editingPost && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="포스트 수정"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingPost(null);
          }}
        >
          <div className="glass-panel-strong modal-panel" ref={editModalRef} tabIndex={-1}>
            <div className="modal-header">
              <h2 className="modal-title">포스트 수정</h2>
              <button
                type="button"
                className="glass-btn icon-square-btn"
                onClick={() => setEditingPost(null)}
                aria-label="닫기"
              >
                <CloseIcon />
              </button>
            </div>
            <ComposerCard
              existingTags={tags}
              mediaOrigin={mediaOrigin}
              initialPost={editingPost}
              onNotify={showToast}
              onCancel={() => setEditingPost(null)}
              onSaved={(updated) => {
                setEditingPost(null);
                setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                setBookmarkPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                if (detailPost?.id === updated.id) setDetailPost(updated);
                showToast('포스트를 수정했습니다.', 'success');
                void refreshTags();
              }}
            />
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="포스트 삭제 확인"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingPost) setDeleteTarget(null);
          }}
        >
          <div
            className="glass-panel-strong modal-panel modal-panel--narrow"
            ref={deleteModalRef}
            tabIndex={-1}
          >
            <div className="modal-header">
              <h2 className="modal-title">포스트 삭제</h2>
              <button
                type="button"
                className="glass-btn icon-square-btn"
                onClick={() => setDeleteTarget(null)}
                aria-label="닫기"
                disabled={deletingPost}
              >
                <CloseIcon />
              </button>
            </div>
            <p className="modal-text">
              이 포스트와 첨부 이미지를 영구 삭제할까요? 삭제하면 되돌릴 수 없습니다.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="glass-btn"
                onClick={() => setDeleteTarget(null)}
                disabled={deletingPost}
              >
                취소
              </button>
              <button
                type="button"
                className="glass-btn btn-danger"
                onClick={() => void confirmDeletePost()}
                disabled={deletingPost}
              >
                {deletingPost ? '삭제 중...' : '삭제'}
              </button>
            </div>
          </div>
        </div>
      )}

      {lightboxState && (
        <ImageLightbox
          mediaList={lightboxState.mediaList}
          index={lightboxState.index}
          mediaOrigin={mediaOrigin}
          onChangeIndex={(next) =>
            setLightboxState((prev) => (prev ? { ...prev, index: next } : null))
          }
          onClose={() => setLightboxState(null)}
        />
      )}

      {showLoginModal && (
        <AdminLoginModal
          onSuccess={() => {
            setIsAdmin(true);
            setShowLoginModal(false);
            showToast('어드민으로 로그인했습니다.', 'success');
          }}
          onClose={() => setShowLoginModal(false)}
        />
      )}

      {toastMessage && (
        <div
          key={toastKey}
          className={`toast-pill toast-pill--${toastVariant}`}
          style={{ animationDuration: `${toastDurationMs}ms` }}
          role={toastVariant === 'error' ? 'alert' : 'status'}
          aria-live={toastVariant === 'error' ? 'assertive' : 'polite'}
        >
          <span className="toast-icon" aria-hidden="true">
            {toastVariant === 'success' ? (
              <CheckIcon width={16} height={16} />
            ) : toastVariant === 'error' ? (
              <AlertIcon width={16} height={16} />
            ) : (
              <InfoIcon width={16} height={16} />
            )}
          </span>
          <span>{toastMessage}</span>
        </div>
      )}
      </div>
    </>
  );
}

export default App;
