export type PostType = 'note' | 'news';
/** 피드 정렬 — latest: 고정 게시물 우선+최신순, views: 조회수 순 */
export type FeedSort = 'latest' | 'views';
export type MediaPreset = 'feed' | 'full';

export interface PostMedia {
  id: string;
  r2Key: string;
  mimeType: string;
  sizeBytes: number;
  alt: string;
  sortOrder: number;
}

export interface PostTagRef {
  id: number;
  name: string;
  slug: string;
}

export interface TagSummary {
  id: number;
  name: string;
  slug: string;
  postCount: number;
  totalViews: number;
  createdAt: string;
  lastUsedAt: string;
  isHot: boolean;
  isNew: boolean;
}

export interface ArchiveStats {
  totalCount: number;
  noteCount: number;
  newsCount: number;
  totalViews: number;
  tagCount: number;
}

export interface LinkPreview {
  url: string;
  title: string;
  description: string;
  image: string;
  domain: string;
}

export interface PostItem {
  id: string;
  type: PostType;
  title: string | null;
  body: string;
  linkUrl: string | null;
  linkTitle: string | null;
  linkDescription: string | null;
  linkImage: string | null;
  linkDomain: string | null;
  isPinned: boolean;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  tags: PostTagRef[];
  media: PostMedia[];
}

export interface FeedResponse {
  items: PostItem[];
  nextCursor: string | null;
  stats: ArchiveStats;
}

export interface TagsResponse {
  tags: TagSummary[];
  stats: ArchiveStats;
}

export interface AppConfig {
  siteOrigin: string;
  mediaOrigin: string;
  profile: {
    name: string;
    handle: string;
    bio: string;
  };
}
