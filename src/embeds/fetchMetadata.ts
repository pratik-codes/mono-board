import { extractDomain, normalizeUrl } from '../utils/format';

export interface LinkMetadata {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  favicon?: string;
  siteName?: string;
  fetchedAt: number;
  fetchFailed?: boolean;
}

async function fetchWithTimeout(url: string, timeoutMs = 5500): Promise<Response> {
  const ctrl = new AbortController();
  const id = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    window.clearTimeout(id);
  }
}

/**
 * CORS-friendly link metadata fetcher using noembed.com then microlink.io,
 * gracefully falling back to basic domain info if offline or blocked.
 */
export async function fetchLinkMetadata(rawUrl: string): Promise<LinkMetadata> {
  const url = normalizeUrl(rawUrl);
  const domain = extractDomain(url);
  const defaultFavicon = `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(domain)}`;

  // 1. Try noembed.com (great for YouTube, Vimeo, SoundCloud, Twitter, CodePen, etc.)
  try {
    const res = await fetchWithTimeout(`https://noembed.com/embed?url=${encodeURIComponent(url)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && !data.error && data.title) {
        return {
          url,
          title: String(data.title),
          description: data.author_name ? `by ${data.author_name}` : undefined,
          image: data.thumbnail_url ? String(data.thumbnail_url) : undefined,
          favicon: defaultFavicon,
          siteName: data.provider_name ? String(data.provider_name) : domain,
          fetchedAt: Date.now(),
        };
      }
    }
  } catch {
    // Fall through to microlink
  }

  // 2. Try api.microlink.io (general OpenGraph extractor with CORS)
  try {
    const res = await fetchWithTimeout(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
    if (res.ok) {
      const json = await res.json();
      const d = json?.data;
      if (d && (d.title || d.description)) {
        return {
          url,
          title: d.title ? String(d.title) : domain,
          description: d.description ? String(d.description) : undefined,
          image: d.image?.url ? String(d.image.url) : undefined,
          favicon: d.logo?.url ? String(d.logo.url) : defaultFavicon,
          siteName: d.publisher ? String(d.publisher) : domain,
          fetchedAt: Date.now(),
        };
      }
    }
  } catch {
    // Graceful fallback below
  }

  return {
    url,
    title: domain,
    favicon: defaultFavicon,
    siteName: domain,
    fetchedAt: Date.now(),
    fetchFailed: true,
  };
}
