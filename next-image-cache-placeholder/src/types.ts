export interface CacheStore {
  get(key: string): Promise<string | null> | string | null;
  set(key: string, value: string): Promise<void> | void;
  delete?(key: string): Promise<void> | void;
  clear?(): Promise<void> | void;
}

export type PlaceholderStrategy = 'blur' | 'color' | 'pixelate';

export interface PlaceholderOptions {
  /**
   * The placeholder generation strategy.
   * - 'blur': Fetches a tiny resized version of the image (or rewritten CDN URL) and returns it as a base64 Data URL.
   * - 'color': Computes a simple average color or CSS gradient based on the image URL or fallback.
   * - 'pixelate': Generates a tiny pixelated SVG representation.
   * @default 'blur'
   */
  strategy?: PlaceholderStrategy;

  /**
   * Custom cache store to persist generated placeholders.
   * If not provided, it defaults to a global in-memory cache store.
   * Set to `null` to disable caching entirely.
   */
  cacheStore?: CacheStore | null;

  /**
   * Whether to check/save results in the cache.
   * @default true
   */
  cache?: boolean;

  /**
   * Quality parameter (1-100) passed to CDNs when fetching a resized placeholder.
   * @default 20
   */
  quality?: number;

  /**
   * Target width of the placeholder image in pixels.
   * @default 10
   */
  width?: number;

  /**
   * Target height of the placeholder image in pixels. Optional.
   * @default 10
   */
  height?: number;

  /**
   * Fallback color to use if fetching or generating the placeholder fails.
   * @default '#e5e7eb' (gray-200)
   */
  fallbackColor?: string;

  /**
   * A custom name to identify custom caches or store paths.
   */
  cacheKeyPrefix?: string;
}

export interface CDNMatcher {
  name: string;
  test: (url: URL) => boolean;
  rewrite: (url: URL, width: number, quality: number) => string;
}
