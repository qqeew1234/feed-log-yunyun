import type {
  AppConfig,
  FeedResponse,
  LinkPreview,
  PostItem,
  PostMedia,
  PostType,
  TagsResponse,
} from '../../shared/types.ts';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `요청 실패 (${res.status})`);
  }
  return data;
}

export function fetchConfig(): Promise<AppConfig> {
  return requestJson<AppConfig>('/api/config');
}

export function fetchAuthMe(): Promise<{ isAdmin: boolean }> {
  return requestJson<{ isAdmin: boolean }>('/api/auth/me');
}

export function loginAdmin(password: string): Promise<{ isAdmin: boolean }> {
  return requestJson<{ isAdmin: boolean }>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
}

export function logoutAdmin(): Promise<{ isAdmin: boolean }> {
  return requestJson<{ isAdmin: boolean }>('/api/auth/logout', {
    method: 'POST',
  });
}

export function fetchFeed(params: {
  type: 'all' | PostType;
  tag?: string | null;
  q?: string;
  cursor?: string | null;
}): Promise<FeedResponse> {
  const search = new URLSearchParams();
  if (params.type !== 'all') search.set('type', params.type);
  if (params.tag) search.set('tag', params.tag);
  if (params.q?.trim()) search.set('q', params.q.trim());
  if (params.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return requestJson<FeedResponse>(`/api/posts${qs ? `?${qs}` : ''}`);
}

export function fetchPostDetail(id: string): Promise<{ item: PostItem }> {
  return requestJson<{ item: PostItem }>(`/api/posts/${encodeURIComponent(id)}`);
}

export function fetchTags(): Promise<TagsResponse> {
  return requestJson<TagsResponse>('/api/tags');
}

export async function recordPostView(id: string): Promise<number | null> {
  const key = `feedlog:viewed:${id}`;
  try {
    if (window.sessionStorage.getItem(key)) {
      return null;
    }
    window.sessionStorage.setItem(key, '1');
  } catch {
    // ignore storage errors
  }

  try {
    const res = await requestJson<{ viewCount: number }>(`/api/posts/${encodeURIComponent(id)}/view`, {
      method: 'POST',
    });
    return res.viewCount;
  } catch {
    return null;
  }
}

export function fetchLinkPreview(url: string): Promise<{ preview: LinkPreview }> {
  return requestJson<{ preview: LinkPreview }>('/api/admin/link-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
}

export async function uploadMediaFile(file: File): Promise<{ media: PostMedia }> {
  const form = new FormData();
  form.append('file', file);
  return requestJson<{ media: PostMedia }>('/api/admin/media', {
    method: 'POST',
    body: form,
  });
}

export function deleteUploadedMedia(id: string): Promise<{ deleted: boolean }> {
  return requestJson<{ deleted: boolean }>(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export interface SavePostPayload {
  type: PostType;
  title?: string | null;
  body: string;
  linkUrl?: string | null;
  linkTitle?: string | null;
  linkDescription?: string | null;
  linkImage?: string | null;
  linkDomain?: string | null;
  isPinned?: boolean;
  tags: string[];
  media: { id: string; alt?: string }[];
}

export function createPost(payload: SavePostPayload): Promise<{ item: PostItem }> {
  return requestJson<{ item: PostItem }>('/api/admin/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updatePost(id: string, payload: SavePostPayload): Promise<{ item: PostItem }> {
  return requestJson<{ item: PostItem }>(`/api/admin/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function togglePinPost(id: string): Promise<{ item: PostItem }> {
  return requestJson<{ item: PostItem }>(`/api/admin/posts/${encodeURIComponent(id)}/pin`, {
    method: 'POST',
  });
}

export function deletePost(id: string): Promise<{ deleted: boolean }> {
  return requestJson<{ deleted: boolean }>(`/api/admin/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
