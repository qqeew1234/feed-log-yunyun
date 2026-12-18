import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ArchiveStats,
  FeedSort,
  PostItem,
  PostMedia,
  TagSummary,
} from '../shared/types.ts';
import { AmbientBackground } from './components/AmbientBackground.tsx';
import { DeleteConfirmModal } from './components/DeleteConfirmModal.tsx';
import { FeedCard } from './components/FeedCard.tsx';
import { FeedSkeletonList } from './components/FeedCardSkeleton.tsx';
import { AlertIcon, EditIcon, InboxIcon } from './components/Icons.tsx';
import { FeedToolbar } from './components/FeedToolbar.tsx';
import { GlobalHeader } from './components/GlobalHeader.tsx';
import type { FeedTab } from './components/LeftFloatingRail.tsx';
import { SearchHeader } from './components/SearchHeader.tsx';
import { Toast } from './components/Toast.tsx';
import { useBookmarks } from './hooks/useBookmarks.ts';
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
import { buildFeedSearchParams, readInitialRoute, type LegalPageKind } from './utils/router.ts';

// 어드민 전용·온디맨드 UI는 초기 번들에서 분리해 지연 로딩한다.
const AdminLoginPage = lazy(() =>
  import('./components/AdminLoginPage.tsx').then((m) => ({ default: m.AdminLoginPage }))
);
const ComposerCard = lazy(() =>
  import('./components/ComposerCard.tsx').then((m) => ({ default: m.ComposerCard }))
);
const ImageLightbox = lazy(() =>
  import('./components/ImageLightbox.tsx').then((m) => ({ default: m.ImageLightbox }))
);
const PostDetailPage = lazy(() =>
  import('./components/PostDetailPage.tsx').then((m) => ({ default: m.PostDetailPage }))
);
const EditPostModal = lazy(() =>
  import('./components/EditPostModal.tsx').then((m) => ({ default: m.EditPostModal }))
);
const LegalPage = lazy(() =>
  import('./components/LegalPage.tsx').then((m) => ({ default: m.LegalPage }))
);

const EMPTY_STATS: ArchiveStats = {
  totalCount: 0,
  noteCount: 0,
  newsCount: 0,
  totalViews: 0,
  tagCount: 0,
};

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
  const [showLoginPage, setShowLoginPage] = useState(initial.openAdmin || initial.compose);
  const [showComposePage, setShowComposePage] = useState(false);
  // /privacy · /terms 법적 고지 전용 페이지
  const [legalPage, setLegalPage] = useState<LegalPageKind | null>(initial.legal);
  // 로그인 성공 후 작성 페이지로 이어갈지 여부
  const loginToComposeRef = useRef(false);
  // 피드 스크롤 위치 — 전용 페이지에서 돌아올 때 복원한다
  const feedScrollRef = useRef(0);
  const wasPageViewRef = useRef(false);

  const [activeTab, setActiveTab] = useState<FeedTab>(initial.tab);
  const [sort, setSort] = useState<FeedSort>(initial.sort);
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
  const detailPostRef = useRef<PostItem | null>(null);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PostItem | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);
  // 필터 변경 중 도착한 낡은 피드 응답이 최신 결과를 덮어쓰지 않게 하는 요청 시퀀스
  const feedSeqRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const statsRefreshTimerRef = useRef<number | null>(null);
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
    detailPostRef.current = detailPost;
  }, [detailPost]);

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
    try {
      window.history.scrollRestoration = 'manual';
    } catch {
      // ignore
    }
    void (async () => {
      try {
        const [cfg, auth] = await Promise.all([fetchConfig(), fetchAuthMe()]);
        setSiteOrigin(cfg.siteOrigin);
        setMediaOrigin(cfg.mediaOrigin);
        setIsAdmin(auth.isAdmin);
        if (auth.isAdmin) {
          if (initial.compose) {
            setShowComposePage(true);
            loginToComposeRef.current = false;
          }
          setShowLoginPage(false);
        } else if (initial.compose) {
          // 비로그인 상태의 /admin/compose → 로그인 후 작성 페이지로 이어간다
          loginToComposeRef.current = true;
        }
      } catch {
        // ignore bootstrap error
      }
    })();
  }, [initial.openAdmin, initial.compose]);

  const refreshTags = useCallback(async () => {
    try {
      const data = await fetchTags();
      setTags(data.tags);
      setStats(data.stats);
    } catch {
      // ignore
    }
  }, []);

  // 조회수 갱신으로 태그 통계를 다시 읽는 요청을 짧은 창으로 합친다 (연속 조회 시 중복 호출 방지).
  const scheduleStatsRefresh = useCallback(() => {
    if (statsRefreshTimerRef.current !== null) return;
    statsRefreshTimerRef.current = window.setTimeout(() => {
      statsRefreshTimerRef.current = null;
      void refreshTags();
    }, 3000);
  }, [refreshTags]);

  useEffect(() => {
    return () => {
      if (statsRefreshTimerRef.current !== null) {
        window.clearTimeout(statsRefreshTimerRef.current);
        statsRefreshTimerRef.current = null;
      }
    };
  }, []);

  const loadFeed = useCallback(async () => {
    const seq = ++feedSeqRef.current;
    setLoading(true);
    setFeedError(null);
    try {
      const apiType = activeTab === 'note' || activeTab === 'news' ? activeTab : 'all';
      const [feedData, tagData] = await Promise.all([
        fetchFeed({
          type: apiType,
          tag: selectedTag,
          q: debouncedQuery,
          sort,
          includeStats: false,
        }),
        fetchTags(),
      ]);
      if (seq !== feedSeqRef.current) return;
      setPosts(feedData.items);
      setNextCursor(feedData.nextCursor);
      setStats(tagData.stats);
      setTags(tagData.tags);
    } catch (err) {
      if (seq !== feedSeqRef.current) return;
      const message = err instanceof Error ? err.message : '피드를 불러오지 못했습니다.';
      setFeedError(message);
      showToast(message, 'error');
    } finally {
      if (seq === feedSeqRef.current) setLoading(false);
    }
  }, [activeTab, selectedTag, debouncedQuery, sort, showToast]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  // Sync URL query params when browsing feed
  useEffect(() => {
    if (detailPost || showLoginPage || showComposePage || legalPage) return;
    const url = new URL(window.location.href);
    if (url.pathname.startsWith('/p/')) return;
    if (url.pathname.startsWith('/admin')) {
      url.pathname = '/';
    }
    const qs = buildFeedSearchParams(activeTab, selectedTag, debouncedQuery, sort).toString();
    window.history.replaceState(null, '', `${url.pathname}${qs ? `?${qs}` : ''}`);
  }, [activeTab, selectedTag, debouncedQuery, sort, detailPost, showLoginPage, showComposePage, legalPage]);

  // 전용 페이지(상세/로그인/작성/법적 고지)에서 피드로 돌아오면 스크롤 위치 복원 + 제목 초기화
  const isPageView = Boolean(detailPost) || showLoginPage || showComposePage || Boolean(legalPage);
  useEffect(() => {
    if (wasPageViewRef.current && !isPageView) {
      window.scrollTo(0, feedScrollRef.current);
      document.title = 'FeedLog (@yunyun) — Note + News 아카이브';
    }
    wasPageViewRef.current = isPageView;
  }, [isPageView]);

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
        scheduleStatsRefresh();
      })();
    },
    [scheduleStatsRefresh]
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

  // 브라우저 뒤로/앞으로: 히스토리 URL에 맞춰 상세/로그인/작성 페이지를 열고 닫는다.
  useEffect(() => {
    const onPopState = () => {
      const route = readInitialRoute();
      setLegalPage(route.legal);
      if (!route.detailId) {
        setShowComposePage(false);
        setShowLoginPage(false);
      }
      if (route.detailId) {
        if (detailPostRef.current?.id === route.detailId) return;
        void (async () => {
          try {
            const { item } = await fetchPostDetail(route.detailId!);
            if (detailPostRef.current?.id !== route.detailId) {
              setDetailPost(item);
              handleTrackView(item.id);
            }
          } catch {
            showToast('요청한 포스트를 찾을 수 없습니다.', 'error');
          }
        })();
      } else {
        if (detailPostRef.current) {
          setDetailPost(null);
        }
        if (route.compose) {
          if (isAdmin) {
            setShowComposePage(true);
          } else {
            loginToComposeRef.current = true;
            setShowLoginPage(true);
          }
        } else if (route.openAdmin && !isAdmin) {
          setShowLoginPage(true);
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [handleTrackView, showToast, isAdmin]);

  const handleOpenDetail = useCallback(
    (post: PostItem) => {
      // 목록에서 처음 여는 경우에만 피드 스크롤 위치를 기억한다 (이전/다음 이동 제외)
      if (!detailPostRef.current) {
        feedScrollRef.current = window.scrollY;
      }
      setDetailPost(post);
      handleTrackView(post.id);
      window.history.pushState(null, '', `/p/${post.id}`);
    },
    [handleTrackView]
  );

  const handleCloseDetail = useCallback(() => {
    setDetailPost(null);
    const url = new URL(window.location.href);
    url.pathname = '/';
    window.history.pushState(null, '', `${url.pathname}${url.search}`);
  }, []);

  const handleSelectTagToggle = useCallback((slug: string) => {
    setSelectedTag((prev) => (prev === slug ? null : slug));
  }, []);

  const handleSelectTagFromDetail = useCallback((slug: string) => {
    setSelectedTag(slug);
  }, []);

  const handleOpenMedia = useCallback(
    (item: PostItem, mediaList: PostMedia[], idx: number) => {
      handleTrackView(item.id);
      setLightboxState({ mediaList, index: idx });
    },
    [handleTrackView]
  );

  const handleEditPost = useCallback((item: PostItem) => {
    setEditingPost(item);
  }, []);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    const seq = feedSeqRef.current;
    setLoadingMore(true);
    try {
      const apiType = activeTab === 'note' || activeTab === 'news' ? activeTab : 'all';
      const res = await fetchFeed({
        type: apiType,
        tag: selectedTag,
        q: debouncedQuery,
        sort,
        cursor: nextCursor,
        includeStats: false,
      });
      // 응답 대기 중 필터가 바뀌어 새 피드가 로드됐다면 낡은 페이지를 덧붙이지 않는다.
      if (seq !== feedSeqRef.current) return;
      setPosts((prev) => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
    } catch (err) {
      if (seq !== feedSeqRef.current) return;
      showToast(err instanceof Error ? err.message : '추가 로드 실패', 'error');
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  const openLoginPage = useCallback((toCompose = false) => {
    loginToComposeRef.current = toCompose;
    feedScrollRef.current = window.scrollY;
    setShowLoginPage(true);
    window.history.pushState(null, '', '/admin');
  }, []);

  const closeLoginPage = useCallback(() => {
    setShowLoginPage(false);
    loginToComposeRef.current = false;
    window.history.pushState(null, '', '/');
  }, []);

  const openComposePage = useCallback(() => {
    if (!detailPostRef.current) {
      feedScrollRef.current = window.scrollY;
    }
    setShowLoginPage(false);
    setShowComposePage(true);
    window.history.pushState(null, '', '/admin/compose');
  }, []);

  const closeComposePage = useCallback(() => {
    setShowComposePage(false);
    const url = new URL(window.location.href);
    url.pathname = '/';
    window.history.pushState(null, '', `${url.pathname}${url.search}`);
  }, []);

  const openLegalPage = useCallback((kind: LegalPageKind) => {
    feedScrollRef.current = window.scrollY;
    setShowLoginPage(false);
    setShowComposePage(false);
    setDetailPost(null);
    setLegalPage(kind);
    window.history.pushState(null, '', kind === 'privacy' ? '/privacy' : '/terms');
  }, []);

  const closeLegalPage = useCallback(() => {
    setLegalPage(null);
    const url = new URL(window.location.href);
    url.pathname = '/';
    window.history.pushState(null, '', `${url.pathname}${url.search}`);
  }, []);

  const handleLoginSuccess = useCallback(() => {
    setIsAdmin(true);
    setShowLoginPage(false);
    if (loginToComposeRef.current) {
      loginToComposeRef.current = false;
      setShowComposePage(true);
      window.history.pushState(null, '', '/admin/compose');
    } else {
      window.history.pushState(null, '', '/');
    }
    showToast('어드민으로 로그인했습니다.', 'success');
  }, [showToast]);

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
      openLoginPage(false);
    }
  };

  const handleShare = useCallback(
    async (post: PostItem) => {
      const shareUrl = `${siteOrigin}/p/${post.id}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('퍼머링크를 복사했습니다.', 'success');
      } catch {
        showToast(shareUrl);
      }
    },
    [siteOrigin, showToast]
  );

  const handleToggleBookmark = useCallback(
    (id: string) => {
      const added = toggleBookmark(id);
      showToast(added ? '저장함에 추가했습니다.' : '저장함에서 제거했습니다.', 'success');
    },
    [toggleBookmark, showToast]
  );

  const handleTogglePin = useCallback(
    async (post: PostItem) => {
      try {
        const { item } = await togglePinPost(post.id);
        showToast(item.isPinned ? '상단에 고정했습니다.' : '고정을 해제했습니다.', 'success');
        await loadFeed();
      } catch (err) {
        showToast(err instanceof Error ? err.message : '고정 변경 실패', 'error');
      }
    },
    [loadFeed, showToast]
  );

  const handleDeletePost = useCallback((post: PostItem) => {
    setDeleteTarget(post);
  }, []);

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
    setSort('latest');
    setSelectedTag(null);
    setQueryInput('');
    setDebouncedQuery('');
    if (detailPost) handleCloseDetail();
  };

  const displayedPosts = useMemo(() => {
    if (activeTab === 'bookmarks') {
      const items = bookmarkPosts.filter((p) => bookmarkedIds.includes(p.id));
      // 저장함은 클라이언트 정렬 — 최신순은 작성순, 조회순은 조회수 우선.
      return [...items].sort((a, b) =>
        sort === 'views'
          ? b.viewCount - a.viewCount || b.createdAt.localeCompare(a.createdAt)
          : b.createdAt.localeCompare(a.createdAt)
      );
    }
    return posts;
  }, [activeTab, posts, bookmarkPosts, bookmarkedIds, sort]);

  const selectedTagName = useMemo(() => {
    if (!selectedTag) return null;
    return tags.find((t) => t.slug === selectedTag)?.name ?? selectedTag;
  }, [selectedTag, tags]);

  // 상세 이전/다음 글 — 현재 표시 목록 순서 기준 (Stitch detail footer)
  const detailIndex = detailPost ? displayedPosts.findIndex((p) => p.id === detailPost.id) : -1;
  const prevPost = detailIndex > 0 ? displayedPosts[detailIndex - 1] : null;
  const nextPost =
    detailIndex >= 0 && detailIndex < displayedPosts.length - 1
      ? displayedPosts[detailIndex + 1]
      : null;

  return (
    <>
      <a href="#main-feed" className="skip-link">
        본문으로 건너뛰기
      </a>
      <AmbientBackground />

      <div className="app-shell" hidden={isPageView || undefined}>
        <GlobalHeader
          isDark={isDark}
          onToggleTheme={toggleTheme}
          isAdmin={isAdmin}
          onAdminAction={() => void handleAdminAction()}
          onResetAll={handleResetAll}
          onCompose={openComposePage}
        />

        <div className="feed-layout">
        <main className="center-feed-col" id="main-feed" tabIndex={-1}>
          {/* Stitch 메인 규격: 히어로(eyebrow+제목) 우측 필터 탭, 아래 검색+정렬 행 */}
          <section className="feed-hero" aria-label="아카이브 탐색 및 필터">
            <div className="feed-hero-row">
              <div className="feed-hero-text">
                <span className="feed-hero-eyebrow">NOTE + NEWS ARCHIVE</span>
                <h1 className="feed-hero-title">읽고 기록한 것들의 조용한 서랍</h1>
              </div>
              <FeedToolbar
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                bookmarkCount={bookmarkCount}
                stats={stats}
              />
            </div>
            <div className="feed-search-row">
              <SearchHeader
                query={queryInput}
                onChangeQuery={setQueryInput}
                selectedTagName={selectedTagName}
                onClearTag={() => setSelectedTag(null)}
              />
              <div className="feed-sort-controls" role="group" aria-label="정렬">
                <button
                  type="button"
                  className={`feed-sort-btn${sort === 'latest' ? ' is-active' : ''}`}
                  aria-pressed={sort === 'latest'}
                  onClick={() => setSort('latest')}
                >
                  최신순
                </button>
                <button
                  type="button"
                  className={`feed-sort-btn${sort === 'views' ? ' is-active' : ''}`}
                  aria-pressed={sort === 'views'}
                  onClick={() => setSort('views')}
                >
                  조회순
                </button>
              </div>
            </div>
          </section>

          {/* 이미 표시할 피드가 있으면 스켈레톤으로 교체하지 않고 기존 목록을 유지한다 —
              필터/정렬 변경 시 카드가 사라졌다 다시 등장하며 튀는 현상을 없앤다. */}
          {(loading || (activeTab === 'bookmarks' && loadingBookmarks)) &&
          displayedPosts.length === 0 ? (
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
                  : selectedTag || debouncedQuery
                    ? '조건에 맞는 피드가 없습니다.'
                    : '표시할 피드가 없습니다.'}
              </div>
              <div className="state-desc">
                {selectedTag || debouncedQuery
                  ? '검색어나 필터를 변경해 보세요.'
                  : isAdmin
                    ? '새 피드 작성 페이지에서 첫 번째 Note 또는 News를 올려보세요.'
                    : '아직 등록된 기록이 없습니다.'}
              </div>
              {(selectedTag || debouncedQuery || activeTab === 'bookmarks') && (
                <button type="button" className="glass-btn" onClick={handleResetAll}>
                  전체 피드 보기
                </button>
              )}
            </div>
          ) : (
            <div className="feed-list" aria-busy={loading || undefined}>
              {displayedPosts.map((post, index) => (
                <FeedCard
                  key={post.id}
                  post={post}
                  featured={index === 0}
                  mediaOrigin={mediaOrigin}
                  selectedTag={selectedTag}
                  query={debouncedQuery}
                  isBookmarked={isBookmarked(post.id)}
                  isAdmin={isAdmin}
                  onOpenDetail={handleOpenDetail}
                  onSelectTag={handleSelectTagToggle}
                  onToggleBookmark={handleToggleBookmark}
                  onShare={handleShare}
                  onTrackView={handleTrackView}
                  onOpenMedia={handleOpenMedia}
                  onEdit={handleEditPost}
                  onTogglePin={handleTogglePin}
                  onDelete={handleDeletePost}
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
      </div>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>FeedLog (@yunyun) · Note + News 아카이브</span>
          <span className="footer-legal-links">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                openLegalPage('privacy');
              }}
            >
              개인정보처리방침
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                openLegalPage('terms');
              }}
            >
              이용약관
            </a>
          </span>
          <span className="footer-domain--long">RSS 2.0 · yunyun.page</span>
          <span className="footer-domain--short">RSS 2.0</span>
        </div>
      </footer>

      {isAdmin && !detailPost && !editingPost && !deleteTarget && !showLoginPage && !showComposePage && (
        <button
          type="button"
          className="admin-fab"
          onClick={openComposePage}
          aria-label="새 글 작성"
        >
          <EditIcon width={20} height={20} />
        </button>
      )}
      </div>

      {legalPage && (
        <Suspense fallback={null}>
          <LegalPage
            kind={legalPage}
            isDark={isDark}
            onToggleTheme={toggleTheme}
            onClose={closeLegalPage}
            onNavigate={openLegalPage}
          />
        </Suspense>
      )}

      {detailPost && (
        <Suspense fallback={null}>
          <PostDetailPage
            post={detailPost}
            mediaOrigin={mediaOrigin}
            isDark={isDark}
            onToggleTheme={toggleTheme}
            isBookmarked={isBookmarked(detailPost.id)}
            suspended={Boolean(lightboxState)}
            prevPost={prevPost}
            nextPost={nextPost}
            onOpenPost={handleOpenDetail}
            onClose={handleCloseDetail}
            onSelectTag={handleSelectTagFromDetail}
            onToggleBookmark={handleToggleBookmark}
            onShare={handleShare}
            onOpenMedia={handleOpenMedia}
          />
        </Suspense>
      )}

      {showLoginPage && !isAdmin && (
        <Suspense fallback={null}>
          <AdminLoginPage
            isDark={isDark}
            onToggleTheme={toggleTheme}
            onSuccess={handleLoginSuccess}
            onClose={closeLoginPage}
          />
        </Suspense>
      )}

      {showComposePage && isAdmin && (
        <Suspense fallback={null}>
          <ComposerCard
            layout="compose-page"
            existingTags={tags}
            mediaOrigin={mediaOrigin}
            onNotify={showToast}
            onClose={closeComposePage}
            onSaved={() => {
              setShowComposePage(false);
              const url = new URL(window.location.href);
              url.pathname = '/';
              window.history.pushState(null, '', `${url.pathname}${url.search}`);
              showToast('피드가 저장되었습니다.', 'success');
              void loadFeed();
            }}
          />
        </Suspense>
      )}

      {editingPost && (
        <Suspense fallback={null}>
          <EditPostModal
            post={editingPost}
            existingTags={tags}
            mediaOrigin={mediaOrigin}
            onClose={() => setEditingPost(null)}
            onNotify={showToast}
            onSaved={(updated) => {
              setEditingPost(null);
              setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
              setBookmarkPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
              if (detailPost?.id === updated.id) setDetailPost(updated);
              showToast('포스트를 수정했습니다.', 'success');
              void refreshTags();
            }}
          />
        </Suspense>
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          deleting={deletingPost}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => void confirmDeletePost()}
        />
      )}

      {lightboxState && (
        <Suspense fallback={null}>
          <ImageLightbox
            mediaList={lightboxState.mediaList}
            index={lightboxState.index}
            mediaOrigin={mediaOrigin}
            onChangeIndex={(next) =>
              setLightboxState((prev) => (prev ? { ...prev, index: next } : null))
            }
            onClose={() => setLightboxState(null)}
          />
        </Suspense>
      )}

      {toastMessage && (
        <Toast key={toastKey} message={toastMessage} variant={toastVariant} durationMs={toastDurationMs} />
      )}
    </>
  );
}

export default App;
