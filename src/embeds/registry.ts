import { normalizeUrl } from '../utils/format';

export interface EmbedMatch {
  providerId: string;
  providerName: string;
  embedUrl: string;
  aspectRatio: number; // width / height
  defaultWidth: number;
  defaultHeight: number;
  thumbnail?: string;
  accentColor: string;
  badgeText: string;
}

export interface EmbedProvider {
  id: string;
  name: string;
  accentColor: string;
  badgeText: string;
  match: (url: string) => EmbedMatch | null;
}

function getYoutubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export const embedProviders: EmbedProvider[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    accentColor: '#ff0000',
    badgeText: 'YouTube',
    match(raw) {
      const id = getYoutubeId(raw);
      if (!id) return null;
      const isShort = /youtube\.com\/shorts\//i.test(raw);
      return {
        providerId: 'youtube',
        providerName: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
        aspectRatio: isShort ? 9 / 16 : 16 / 9,
        defaultWidth: isShort ? 290 : 440,
        defaultHeight: isShort ? 515 : 272,
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        accentColor: '#ff0000',
        badgeText: isShort ? 'YouTube Short' : 'YouTube',
      };
    },
  },
  {
    id: 'instagram',
    name: 'Instagram',
    accentColor: '#e1306c',
    badgeText: 'Instagram',
    match(raw) {
      const m = raw.match(/instagram\.com\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
      if (!m) return null;
      const kind = m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase();
      const code = m[2];
      return {
        providerId: 'instagram',
        providerName: 'Instagram',
        embedUrl: `https://www.instagram.com/${kind}/${code}/embed/`,
        aspectRatio: 4 / 5,
        defaultWidth: 360,
        defaultHeight: 460,
        accentColor: '#e1306c',
        badgeText: kind === 'reel' ? 'Instagram Reel' : 'Instagram',
      };
    },
  },
  {
    id: 'vimeo',
    name: 'Vimeo',
    accentColor: '#1ab7ea',
    badgeText: 'Vimeo',
    match(raw) {
      const m = raw.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
      if (!m) return null;
      return {
        providerId: 'vimeo',
        providerName: 'Vimeo',
        embedUrl: `https://player.vimeo.com/video/${m[1]}?autoplay=1`,
        aspectRatio: 16 / 9,
        defaultWidth: 440,
        defaultHeight: 272,
        accentColor: '#1ab7ea',
        badgeText: 'Vimeo',
      };
    },
  },
  {
    id: 'spotify',
    name: 'Spotify',
    accentColor: '#1db954',
    badgeText: 'Spotify',
    match(raw) {
      const m = raw.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/i);
      if (!m) return null;
      const kind = m[1].toLowerCase();
      const isCompact = kind === 'track' || kind === 'episode';
      return {
        providerId: 'spotify',
        providerName: 'Spotify',
        embedUrl: `https://open.spotify.com/embed/${kind}/${m[2]}?utm_source=generator`,
        aspectRatio: isCompact ? 380 / 152 : 380 / 352,
        defaultWidth: 380,
        defaultHeight: isCompact ? 182 : 352,
        accentColor: '#1db954',
        badgeText: 'Spotify',
      };
    },
  },
  {
    id: 'soundcloud',
    name: 'SoundCloud',
    accentColor: '#ff5500',
    badgeText: 'SoundCloud',
    match(raw) {
      if (!/^https?:\/\/(?:www\.|m\.)?soundcloud\.com\/[^/]+\/[^/]+/i.test(raw)) return null;
      return {
        providerId: 'soundcloud',
        providerName: 'SoundCloud',
        embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(raw)}&color=%230071e3&auto_play=false&show_teaser=true`,
        aspectRatio: 400 / 180,
        defaultWidth: 400,
        defaultHeight: 200,
        accentColor: '#ff5500',
        badgeText: 'SoundCloud',
      };
    },
  },
  {
    id: 'twitter',
    name: 'X / Twitter',
    accentColor: '#111111',
    badgeText: 'X Post',
    match(raw) {
      const m = raw.match(/(?:twitter\.com|x\.com)\/[^/]+\/status\/(\d+)/i);
      if (!m) return null;
      return {
        providerId: 'twitter',
        providerName: 'X / Twitter',
        embedUrl: `https://platform.twitter.com/embed/Tweet.html?id=${m[1]}&dnt=true`,
        aspectRatio: 380 / 360,
        defaultWidth: 380,
        defaultHeight: 360,
        accentColor: '#111111',
        badgeText: 'X / Twitter',
      };
    },
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    accentColor: '#fe2c55',
    badgeText: 'TikTok',
    match(raw) {
      const m = raw.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/i);
      if (!m) return null;
      return {
        providerId: 'tiktok',
        providerName: 'TikTok',
        embedUrl: `https://www.tiktok.com/embed/v2/${m[1]}`,
        aspectRatio: 325 / 540,
        defaultWidth: 325,
        defaultHeight: 540,
        accentColor: '#fe2c55',
        badgeText: 'TikTok',
      };
    },
  },
  {
    id: 'figma',
    name: 'Figma',
    accentColor: '#a259ff',
    badgeText: 'Figma',
    match(raw) {
      if (!/figma\.com\/(file|design|proto|board|deck)\//i.test(raw)) return null;
      return {
        providerId: 'figma',
        providerName: 'Figma',
        embedUrl: `https://www.figma.com/embed?embed_host=mono-board&url=${encodeURIComponent(raw)}`,
        aspectRatio: 16 / 10,
        defaultWidth: 480,
        defaultHeight: 320,
        accentColor: '#a259ff',
        badgeText: 'Figma',
      };
    },
  },
  {
    id: 'gmaps',
    name: 'Google Maps',
    accentColor: '#34a853',
    badgeText: 'Maps',
    match(raw) {
      if (!/(?:google\.[a-z.]+\/maps|maps\.google\.com|maps\.app\.goo\.gl)/i.test(raw)) return null;
      const coordMatch = raw.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      const qMatch = raw.match(/[?&](?:q|query)=([^&]+)/);
      const placeMatch = raw.match(/\/maps\/place\/([^/@]+)/);
      const query = coordMatch
        ? `${coordMatch[1]},${coordMatch[2]}`
        : qMatch
          ? decodeURIComponent(qMatch[1])
          : placeMatch
            ? decodeURIComponent(placeMatch[1].replace(/\+/g, ' '))
            : 'San Francisco';
      return {
        providerId: 'gmaps',
        providerName: 'Google Maps',
        embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=13&output=embed`,
        aspectRatio: 16 / 10,
        defaultWidth: 420,
        defaultHeight: 280,
        accentColor: '#34a853',
        badgeText: 'Google Maps',
      };
    },
  },
  {
    id: 'loom',
    name: 'Loom',
    accentColor: '#625df5',
    badgeText: 'Loom',
    match(raw) {
      const m = raw.match(/loom\.com\/(?:share|embed)\/([a-f0-9]+)/i);
      if (!m) return null;
      return {
        providerId: 'loom',
        providerName: 'Loom',
        embedUrl: `https://www.loom.com/embed/${m[1]}`,
        aspectRatio: 16 / 9,
        defaultWidth: 440,
        defaultHeight: 272,
        accentColor: '#625df5',
        badgeText: 'Loom',
      };
    },
  },
  {
    id: 'codepen',
    name: 'CodePen',
    accentColor: '#0ebeff',
    badgeText: 'CodePen',
    match(raw) {
      const m = raw.match(/codepen\.io\/([^/]+)\/(?:pen|full|details)\/([A-Za-z0-9]+)/i);
      if (!m) return null;
      return {
        providerId: 'codepen',
        providerName: 'CodePen',
        embedUrl: `https://codepen.io/${m[1]}/embed/${m[2]}?default-tab=result`,
        aspectRatio: 16 / 10,
        defaultWidth: 460,
        defaultHeight: 300,
        accentColor: '#0ebeff',
        badgeText: 'CodePen',
      };
    },
  },
  {
    id: 'pdf',
    name: 'PDF',
    accentColor: '#d9383a',
    badgeText: 'PDF',
    match(raw) {
      if (!/\.pdf(\?.*|#.*)?$/i.test(raw)) return null;
      return {
        providerId: 'pdf',
        providerName: 'PDF Document',
        embedUrl: raw,
        aspectRatio: 3 / 4,
        defaultWidth: 400,
        defaultHeight: 480,
        accentColor: '#d9383a',
        badgeText: 'PDF',
      };
    },
  },
];

export function matchEmbedUrl(rawUrl: string): EmbedMatch | null {
  const url = normalizeUrl(rawUrl);
  if (!url) return null;
  for (const provider of embedProviders) {
    const match = provider.match(url);
    if (match) return match;
  }
  return null;
}

export function getEmbedProvider(id: string): EmbedProvider | undefined {
  return embedProviders.find((p) => p.id === id);
}
