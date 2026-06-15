import type { CacheStore } from './types';

export class InMemoryCacheStore implements CacheStore {
  private cache = new Map<string, string>();

  get(key: string): string | null {
    return this.cache.get(key) || null;
  }

  set(key: string, value: string): void {
    this.cache.set(key, value);
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

export class FileSystemCacheStore implements CacheStore {
  private cacheDir: string = '';
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;
  private fs: any = null;
  private path: any = null;

  constructor(cacheDir?: string) {
    if (typeof window === 'undefined') {
      this.initPromise = this.initialize(cacheDir);
    }
  }

  private async initialize(customDir?: string) {
    try {
      // Verify Node environment
      if (typeof process !== 'undefined' && process.versions && process.versions.node) {
        // Dynamic import standard Node modules to support both ESM and CommonJS
        const fsModule = await import('fs/promises');
        const pathModule = await import('path');
        this.fs = fsModule.default || fsModule;
        this.path = pathModule.default || pathModule;

        const defaultDir = this.path.join(
          process.cwd(),
          '.next',
          'cache',
          'next-image-cache-placeholder'
        );
        this.cacheDir = customDir || defaultDir;
        this.isInitialized = true;
      }
    } catch (e) {
      // Dynamic import failed (e.g. Edge runtime or serverless setup without fs)
      this.isInitialized = false;
    }
  }

  private async ensureInitialized() {
    if (this.initPromise) {
      await this.initPromise;
    }
  }

  private getFilePath(key: string): string {
    if (!this.isInitialized) return '';
    
    // Create a safe base64url-like key representation for the file system
    const safeKey = typeof Buffer !== 'undefined'
      ? Buffer.from(key).toString('base64')
          .replace(/=/g, '')
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
      : btoa(encodeURIComponent(key))
          .replace(/=/g, '')
          .replace(/\+/g, '-')
          .replace(/\//g, '_');
          
    return this.path.join(this.cacheDir, `${safeKey}.txt`);
  }

  async get(key: string): Promise<string | null> {
    await this.ensureInitialized();
    if (!this.isInitialized) return null;
    try {
      const filePath = this.getFilePath(key);
      return await this.fs.readFile(filePath, 'utf8');
    } catch (e) {
      return null;
    }
  }

  async set(key: string, value: string): Promise<void> {
    await this.ensureInitialized();
    if (!this.isInitialized) return;
    try {
      const filePath = this.getFilePath(key);
      await this.fs.mkdir(this.cacheDir, { recursive: true });
      await this.fs.writeFile(filePath, value, 'utf8');
    } catch (e) {
      // Fail silently to avoid breaking page rendering
      console.warn('[next-image-cache-placeholder] Could not save cache to disk:', e);
    }
  }

  async delete(key: string): Promise<void> {
    await this.ensureInitialized();
    if (!this.isInitialized) return;
    try {
      const filePath = this.getFilePath(key);
      await this.fs.unlink(filePath);
    } catch (e) {
      // Ignore
    }
  }

  async clear(): Promise<void> {
    await this.ensureInitialized();
    if (!this.isInitialized) return;
    try {
      await this.fs.rm(this.cacheDir, { recursive: true, force: true });
    } catch (e) {
      // Ignore
    }
  }
}

// Default in-memory cache instance shared globally
export const globalMemoryCache = new InMemoryCacheStore();
export const globalFileCache = new FileSystemCacheStore();
