import type { PlaceholderOptions, CDNMatcher } from './types';
import { globalFileCache, globalMemoryCache } from './cache';

const CDN_MATCHERS: CDNMatcher[] = [
  {
    name: 'unsplash',
    test: (url) => url.hostname.includes('unsplash.com'),
    rewrite: (url, width, quality) => {
      const newUrl = new URL(url.toString());
      newUrl.searchParams.set('w', width.toString());
      newUrl.searchParams.set('q', quality.toString());
      newUrl.searchParams.set('fm', 'webp');
      return newUrl.toString();
    },
  },
  {
    name: 'cloudinary',
    test: (url) => url.hostname.includes('res.cloudinary.com'),
    rewrite: (url, width, quality) => {
      const urlStr = url.toString();
      const uploadIdx = urlStr.indexOf('/upload/');
      if (uploadIdx !== -1) {
        const insertIdx = uploadIdx + 8;
        return `${urlStr.slice(0, insertIdx)}c_scale,w_${width},q_${quality}/${urlStr.slice(insertIdx)}`;
      }
      return urlStr;
    },
  },
  {
    name: 'imgix',
    test: (url) => url.hostname.includes('imgix.net') || url.searchParams.has('ixlib'),
    rewrite: (url, width, quality) => {
      const newUrl = new URL(url.toString());
      newUrl.searchParams.set('w', width.toString());
      newUrl.searchParams.set('q', quality.toString());
      newUrl.searchParams.set('auto', 'format');
      return newUrl.toString();
    },
  },
  {
    name: 'shopify',
    test: (url) => url.hostname.includes('cdn.shopify.com'),
    rewrite: (url, width, quality) => {
      const newUrl = new URL(url.toString());
      newUrl.searchParams.set('width', width.toString());
      newUrl.searchParams.set('quality', quality.toString());
      return newUrl.toString();
    },
  },
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

function getHarmoniousColors(seed: number): [string, string, string] {
  const h1 = seed % 360;
  const h2 = (h1 + 45) % 360; // Analogous harmony
  const h3 = (h1 + 135) % 360; // Triadic harmony
  
  // Harmonic premium pastels
  const s = 45 + (seed % 15); // 45% - 60%
  const l = 75 + (seed % 10); // 75% - 85%
  
  return [
    `hsl(${h1}, ${s}%, ${l}%)`,
    `hsl(${h2}, ${s}%, ${l}%)`,
    `hsl(${h3}, ${s}%, ${l}%)`,
  ];
}

export function generateGradientSvg(src: string, width = 10, height = 10): string {
  const seed = hashString(src);
  const [c1, c2, c3] = getHarmoniousColors(seed);
  
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%">
      <defs>
        <linearGradient id="g-${seed}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${c1}" />
          <stop offset="50%" stop-color="${c2}" />
          <stop offset="100%" stop-color="${c3}" />
        </linearGradient>
        <filter id="b-${seed}">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>
      <rect width="100%" height="100%" fill="url(#g-${seed})" filter="url(#b-${seed})" transform="scale(1.2) translate(-1, -1)" />
    </svg>
  `.trim().replace(/\s+/g, ' ');

  const base64 = typeof Buffer !== 'undefined'
    ? Buffer.from(svg).toString('base64')
    : btoa(unescape(encodeURIComponent(svg)));
    
  return `data:image/svg+xml;base64,${base64}`;
}

export function generatePixelateSvg(src: string, width = 4, height = 4): string {
  const seed = hashString(src);
  const [c1, c2, c3] = getHarmoniousColors(seed);
  const colors = [c1, c2, c3, c2, c3, c1, c3, c1, c2];
  
  let rects = '';
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      const color = colors[(y * 3 + x + seed) % colors.length];
      rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}" />`;
    }
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 3" width="100%" height="100%" shape-rendering="crispEdges">
      ${rects}
    </svg>
  `.trim().replace(/\s+/g, ' ');

  const base64 = typeof Buffer !== 'undefined'
    ? Buffer.from(svg).toString('base64')
    : btoa(unescape(encodeURIComponent(svg)));
    
  return `data:image/svg+xml;base64,${base64}`;
}

export function generateSolidColorSvg(color: string): string {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" width="100%" height="100%">
      <rect width="1" height="1" fill="${color}" />
    </svg>
  `.trim().replace(/\s+/g, ' ');

  const base64 = typeof Buffer !== 'undefined'
    ? Buffer.from(svg).toString('base64')
    : btoa(unescape(encodeURIComponent(svg)));
    
  return `data:image/svg+xml;base64,${base64}`;
}

async function fetchAndBase64(urlStr: string): Promise<string> {
  const res = await fetch(urlStr);
  if (!res.ok) {
    throw new Error(`Failed to fetch image: ${res.statusText}`);
  }
  const contentType = res.headers.get('content-type') || 'image/jpeg';
  const arrayBuffer = await res.arrayBuffer();

  let base64 = '';
  if (typeof Buffer !== 'undefined') {
    base64 = Buffer.from(arrayBuffer).toString('base64');
  } else {
    const bytes = new Uint8Array(arrayBuffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    base64 = btoa(binary);
  }

  return `data:${contentType};base64,${base64}`;
}

/**
 * Gets or generates a base64 image cache placeholder.
 *
 * @param src The source image URL.
 * @param options Generator options including strategy, quality, width, and cacheStore.
 * @returns A promise resolving to a base64 data URL placeholder.
 */
export async function getPlaceholder(
  src: string,
  options: PlaceholderOptions = {}
): Promise<string> {
  const {
    strategy = 'blur',
    cacheStore = globalFileCache,
    cache = true,
    quality = 20,
    width = 10,
    height = 10,
    fallbackColor = '#e5e7eb',
    cacheKeyPrefix = '',
  } = options;

  // 1. Generate unique cache key
  const cacheKey = `${cacheKeyPrefix}:${strategy}:${width}x${height}:${quality}:${src}`;

  // 2. Check cache if enabled
  if (cache && cacheStore) {
    try {
      const cached = await cacheStore.get(cacheKey);
      if (cached) return cached;
    } catch (e) {
      // Ignore cache retrieval errors
    }
  }

  let result = '';

  try {
    if (strategy === 'blur') {
      let isCdnUrl = false;
      let rewrittenUrl = '';

      if (src.startsWith('http://') || src.startsWith('https://')) {
        try {
          const url = new URL(src);
          for (const matcher of CDN_MATCHERS) {
            if (matcher.test(url)) {
              rewrittenUrl = matcher.rewrite(url, width, quality);
              isCdnUrl = true;
              break;
            }
          }
        } catch (e) {
          // Invalid URL structure, keep as local path
        }
      }

      if (isCdnUrl && rewrittenUrl) {
        result = await fetchAndBase64(rewrittenUrl);
      } else {
        // Fallback to a gorgeous, fast vector gradient if it's not a known CDN
        // to avoid server memory/processing overhead.
        result = generateGradientSvg(src, width, height);
      }
    } else if (strategy === 'pixelate') {
      result = generatePixelateSvg(src, width, height);
    } else {
      // Solid color strategy
      result = generateSolidColorSvg(fallbackColor);
    }
  } catch (err) {
    // Graceful fallback to solid color
    result = generateSolidColorSvg(fallbackColor);
  }

  // 3. Save cache if enabled
  if (cache && cacheStore && result) {
    try {
      await cacheStore.set(cacheKey, result);
    } catch (e) {
      // Ignore cache write errors
    }
  }

  return result;
}
