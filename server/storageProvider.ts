import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { Request, Response } from 'express';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { UPLOADS_DIR, VIDEOS_DIR, THUMBNAILS_DIR, IMAGES_DIR, streamVideoFile } from './storage';
import { logger } from './logger';

export interface StorageProviderConfig {
  provider: 'local' | 'r2' | 's3' | 'gcs';
  bucketName?: string;
  endpoint?: string;
  region?: string;
  cdnDomain?: string;
}

export interface R2StorageConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl?: string;
  endpoint?: string;
}

export interface IStorageProvider {
  readonly providerType: 'local' | 'r2' | 's3' | 'gcs';
  getProviderName(): string;
  init(): Promise<void> | void;
  isAvailable(): boolean;
  getVideoDiskPath(filename: string): string | null;
  getPublicVideoUrl(filename: string, isPrivate?: boolean): string;
  getPublicThumbnailUrl(filename: string): string;
  getPublicImageUrl(filename: string): string;
  deleteVideo(filename: string): Promise<boolean>;
  deleteThumbnail(filename: string): Promise<boolean>;
  deleteImage(filename: string): Promise<boolean>;
  streamVideo(filename: string, req: Request, res: Response): Promise<void> | void;
  
  // Real object storage capabilities
  uploadObject?(key: string, body: Buffer | Uint8Array | Readable | string, contentType: string, isPrivate?: boolean): Promise<{ key: string; location?: string }>;
  uploadLocalFile?(localPath: string, key: string, contentType: string, isPrivate?: boolean): Promise<{ key: string; location?: string }>;
  downloadObject?(key: string, range?: string): Promise<{ body: any; contentLength?: number; contentType?: string; contentRange?: string; etag?: string }>;
  deleteObject?(key: string): Promise<boolean>;
  checkObjectExists?(key: string): Promise<boolean>;
  getSignedDownloadUrl?(key: string, expiresInSeconds?: number): Promise<string>;
  getSignedUploadUrl?(key: string, contentType: string, expiresInSeconds?: number): Promise<string>;
}

/**
 * Local Filesystem Storage Provider (Default)
 * Preserves existing /uploads/ architecture with path traversal security and HTTP 206 byte-range streaming.
 */
export class LocalStorageProvider implements IStorageProvider {
  readonly providerType = 'local' as const;

  getProviderName(): string {
    return this.providerType;
  }

  init(): void {
    [VIDEOS_DIR, THUMBNAILS_DIR, IMAGES_DIR].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });
    logger.info('LocalStorageProvider initialized', { videosDir: VIDEOS_DIR, imagesDir: IMAGES_DIR });
  }

  isAvailable(): boolean {
    try {
      return fs.existsSync(VIDEOS_DIR) && fs.existsSync(THUMBNAILS_DIR) && fs.existsSync(IMAGES_DIR);
    } catch {
      return false;
    }
  }

  getVideoDiskPath(filename: string): string | null {
    const cleanFilename = path.basename(filename);
    const fullPath = path.join(VIDEOS_DIR, cleanFilename);
    const resolved = path.resolve(fullPath);
    if (!resolved.startsWith(path.resolve(VIDEOS_DIR))) {
      return null;
    }
    return fs.existsSync(resolved) ? resolved : null;
  }

  getPublicVideoUrl(filename: string, isPrivate = false): string {
    const cleanFilename = path.basename(filename);
    return `/api/storage/videos/${cleanFilename}`;
  }

  getPublicThumbnailUrl(filename: string): string {
    const cleanFilename = path.basename(filename);
    return `/uploads/thumbnails/${cleanFilename}`;
  }

  getPublicImageUrl(filename: string): string {
    const cleanFilename = path.basename(filename);
    return `/uploads/images/${cleanFilename}`;
  }

  async deleteVideo(filename: string): Promise<boolean> {
    const filePath = this.getVideoDiskPath(filename);
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
        logger.info('Video file deleted from local storage', { filename });
        return true;
      } catch (err: any) {
        logger.warn('Failed to delete video file', { filename, error: err.message });
        return false;
      }
    }
    return false;
  }

  async deleteThumbnail(filename: string): Promise<boolean> {
    const cleanFilename = path.basename(filename);
    const filePath = path.join(THUMBNAILS_DIR, cleanFilename);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(THUMBNAILS_DIR))) return false;

    if (fs.existsSync(resolved)) {
      try {
        fs.unlinkSync(resolved);
        logger.info('Thumbnail file deleted from local storage', { filename });
        return true;
      } catch (err: any) {
        logger.warn('Failed to delete thumbnail file', { filename, error: err.message });
        return false;
      }
    }
    return false;
  }

  async deleteImage(filename: string): Promise<boolean> {
    const cleanFilename = path.basename(filename);
    const filePath = path.join(IMAGES_DIR, cleanFilename);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(IMAGES_DIR))) return false;

    if (fs.existsSync(resolved)) {
      try {
        fs.unlinkSync(resolved);
        logger.info('Image file deleted from local storage', { filename });
        return true;
      } catch (err: any) {
        logger.warn('Failed to delete image file', { filename, error: err.message });
        return false;
      }
    }
    return false;
  }

  streamVideo(filename: string, req: Request, res: Response): void {
    const cleanFilename = path.basename(filename);
    const filePath = path.join(VIDEOS_DIR, cleanFilename);
    streamVideoFile(filePath, req, res);
  }

  // Unified object methods for Local Storage
  async uploadObject(key: string, body: Buffer | Uint8Array | Readable | string, contentType: string): Promise<{ key: string; location?: string }> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    const targetPath = path.join(UPLOADS_DIR, cleanKey);
    const targetDir = path.dirname(targetPath);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    if (typeof body === 'string' || Buffer.isBuffer(body) || body instanceof Uint8Array) {
      fs.writeFileSync(targetPath, body);
    } else if (body && typeof (body as any).pipe === 'function') {
      const writeStream = fs.createWriteStream(targetPath);
      await new Promise<void>((resolve, reject) => {
        (body as Readable).pipe(writeStream);
        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
      });
    }
    return { key, location: `/uploads/${cleanKey}` };
  }

  async uploadLocalFile(localPath: string, key: string, contentType: string): Promise<{ key: string; location?: string }> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    const targetPath = path.join(UPLOADS_DIR, cleanKey);
    const targetDir = path.dirname(targetPath);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    if (path.resolve(localPath) !== path.resolve(targetPath)) {
      fs.copyFileSync(localPath, targetPath);
    }
    return { key, location: `/uploads/${cleanKey}` };
  }

  async checkObjectExists(key: string): Promise<boolean> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    const targetPath = path.join(UPLOADS_DIR, cleanKey);
    return fs.existsSync(targetPath);
  }

  async deleteObject(key: string): Promise<boolean> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    const targetPath = path.join(UPLOADS_DIR, cleanKey);
    if (fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  async getSignedDownloadUrl(key: string): Promise<string> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    return `/uploads/${cleanKey}`;
  }

  async getSignedUploadUrl(): Promise<string> {
    return `/api/videos/upload`;
  }
}

/**
 * Real Cloudflare R2 Storage Provider
 * Implements genuine S3-compatible object operations using @aws-sdk/client-s3 and @aws-sdk/s3-request-presigner.
 */
export class R2StorageProvider implements IStorageProvider {
  readonly providerType = 'r2' as const;

  getProviderName(): string {
    return this.providerType;
  }
  private s3Client: S3Client;
  private bucketName: string;
  private publicUrl?: string;
  private accountId: string;
  private fallbackLocal: LocalStorageProvider;

  constructor(config: R2StorageConfig, customClient?: S3Client) {
    this.accountId = config.accountId;
    this.bucketName = config.bucketName;
    this.publicUrl = config.publicUrl?.replace(/\/$/, '');
    this.fallbackLocal = new LocalStorageProvider();

    if (customClient) {
      this.s3Client = customClient;
    } else {
      const endpoint = config.endpoint || (this.accountId ? `https://${this.accountId}.r2.cloudflarestorage.com` : undefined);
      if (!endpoint) {
        throw new Error('R2StorageProvider requires accountId or custom endpoint');
      }

      this.s3Client = new S3Client({
        region: 'auto',
        endpoint,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey
        }
      });
    }
  }

  getClient(): S3Client {
    return this.s3Client;
  }

  getBucketName(): string {
    return this.bucketName;
  }

  getAccountId(): string {
    return this.accountId;
  }

  getPublicUrl(): string | undefined {
    return this.publicUrl;
  }

  async init(): Promise<void> {
    // Keep local temporary scratch directories initialized
    this.fallbackLocal.init();
    logger.info(`[R2 Storage] Provider initialized for bucket: ${this.bucketName}`);
  }

  isAvailable(): boolean {
    return !!(this.s3Client && this.bucketName);
  }

  getVideoDiskPath(filename: string): string | null {
    // In R2 mode, files reside in cloud storage; return disk path only if local copy exists
    return this.fallbackLocal.getVideoDiskPath(filename);
  }

  getPublicVideoUrl(filename: string, isPrivate = false): string {
    const cleanFilename = path.basename(filename);
    // Security Rule: Private videos MUST NEVER be made accessible via permanent public URLs
    if (isPrivate) {
      return `/api/storage/videos/${cleanFilename}`;
    }
    if (this.publicUrl) {
      return `${this.publicUrl}/videos/${cleanFilename}`;
    }
    return `/api/storage/videos/${cleanFilename}`;
  }

  getPublicThumbnailUrl(filename: string): string {
    const cleanFilename = path.basename(filename);
    if (this.publicUrl) {
      return `${this.publicUrl}/thumbnails/${cleanFilename}`;
    }
    return `/uploads/thumbnails/${cleanFilename}`;
  }

  getPublicImageUrl(filename: string): string {
    const cleanFilename = path.basename(filename);
    if (this.publicUrl) {
      return `${this.publicUrl}/images/${cleanFilename}`;
    }
    return `/uploads/images/${cleanFilename}`;
  }

  /**
   * Upload an arbitrary buffer or stream to R2
   */
  async uploadObject(
    key: string,
    body: Buffer | Uint8Array | Readable | string,
    contentType: string,
    isPrivate = false
  ): Promise<{ key: string; location?: string }> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    const cmd = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: cleanKey,
      Body: body,
      ContentType: contentType
    });

    await this.s3Client.send(cmd);
    logger.info('[R2 Storage] Uploaded object successfully', { key: cleanKey, contentType });

    let location: string | undefined;
    if (!isPrivate && this.publicUrl) {
      location = `${this.publicUrl}/${cleanKey}`;
    }

    return { key: cleanKey, location };
  }

  /**
   * Upload a local file from disk to R2 using streaming
   */
  async uploadLocalFile(
    localPath: string,
    key: string,
    contentType: string,
    isPrivate = false
  ): Promise<{ key: string; location?: string }> {
    if (!fs.existsSync(localPath)) {
      throw new Error(`Local file not found for upload: ${localPath}`);
    }

    const cleanKey = key.replace(/^[/\\]+/, '');
    const stat = fs.statSync(localPath);
    const fileStream = fs.createReadStream(localPath);

    const cmd = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: cleanKey,
      Body: fileStream,
      ContentLength: stat.size,
      ContentType: contentType
    });

    await this.s3Client.send(cmd);
    logger.info('[R2 Storage] Uploaded local file to R2 successfully', { key: cleanKey, sizeBytes: stat.size, contentType });

    let location: string | undefined;
    if (!isPrivate && this.publicUrl) {
      location = `${this.publicUrl}/${cleanKey}`;
    }

    return { key: cleanKey, location };
  }

  /**
   * Download / Read object from R2 with optional HTTP Range header
   */
  async downloadObject(
    key: string,
    range?: string
  ): Promise<{ body: any; contentLength?: number; contentType?: string; contentRange?: string; etag?: string }> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    const cmd = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: cleanKey,
      Range: range
    });

    const res = await this.s3Client.send(cmd);
    return {
      body: res.Body,
      contentLength: res.ContentLength,
      contentType: res.ContentType,
      contentRange: res.ContentRange,
      etag: res.ETag
    };
  }

  /**
   * Check if an object exists in R2 via HeadObject
   */
  async checkObjectExists(key: string): Promise<boolean> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    try {
      const cmd = new HeadObjectCommand({
        Bucket: this.bucketName,
        Key: cleanKey
      });
      await this.s3Client.send(cmd);
      return true;
    } catch (err: any) {
      if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
        return false;
      }
      throw err;
    }
  }

  /**
   * Delete an object from R2
   */
  async deleteObject(key: string): Promise<boolean> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    try {
      const cmd = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: cleanKey
      });
      await this.s3Client.send(cmd);
      logger.info('[R2 Storage] Deleted object from R2', { key: cleanKey });
      return true;
    } catch (err: any) {
      logger.warn('[R2 Storage] Failed to delete object from R2', { key: cleanKey, error: err.message });
      return false;
    }
  }

  /**
   * Generate temporary presigned download URL for private videos or secure assets
   */
  async getSignedDownloadUrl(key: string, expiresInSeconds = 900): Promise<string> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    const cmd = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: cleanKey
    });
    return await getSignedUrl(this.s3Client, cmd, { expiresIn: expiresInSeconds });
  }

  /**
   * Generate presigned upload URL for direct browser uploads
   */
  async getSignedUploadUrl(key: string, contentType: string, expiresInSeconds = 900): Promise<string> {
    const cleanKey = key.replace(/^[/\\]+/, '');
    const cmd = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: cleanKey,
      ContentType: contentType
    });
    return await getSignedUrl(this.s3Client, cmd, { expiresIn: expiresInSeconds });
  }

  async deleteVideo(filename: string): Promise<boolean> {
    const cleanFilename = path.basename(filename);
    const deletedR2 = await this.deleteObject(`videos/${cleanFilename}`);
    // Also clean local file if exists
    await this.fallbackLocal.deleteVideo(cleanFilename);
    return deletedR2;
  }

  async deleteThumbnail(filename: string): Promise<boolean> {
    const cleanFilename = path.basename(filename);
    const deletedR2 = await this.deleteObject(`thumbnails/${cleanFilename}`);
    await this.fallbackLocal.deleteThumbnail(cleanFilename);
    return deletedR2;
  }

  async deleteImage(filename: string): Promise<boolean> {
    const cleanFilename = path.basename(filename);
    const deletedR2 = await this.deleteObject(`images/${cleanFilename}`);
    await this.fallbackLocal.deleteImage(cleanFilename);
    return deletedR2;
  }

  /**
   * Stream video directly from R2 using HTTP 206 Partial Content
   */
  async streamVideo(filename: string, req: Request, res: Response): Promise<void> {
    const cleanFilename = path.basename(filename);
    const key = `videos/${cleanFilename}`;

    // First check if local disk copy is available (for legacy videos or fast path)
    const localDiskPath = this.fallbackLocal.getVideoDiskPath(cleanFilename);
    if (localDiskPath && fs.existsSync(localDiskPath)) {
      return this.fallbackLocal.streamVideo(cleanFilename, req, res);
    }

    try {
      const range = req.headers.range;
      const download = await this.downloadObject(key, range);

      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Content-Type', download.contentType || 'video/mp4');

      if (download.contentRange) {
        res.status(206);
        res.setHeader('Content-Range', download.contentRange);
      } else {
        res.status(200);
      }

      if (download.contentLength !== undefined) {
        res.setHeader('Content-Length', download.contentLength);
      }

      if (download.body && typeof (download.body as any).pipe === 'function') {
        (download.body as Readable).pipe(res);
      } else if (download.body && typeof (download.body as any).transformToByteArray === 'function') {
        const bytes = await (download.body as any).transformToByteArray();
        res.end(Buffer.from(bytes));
      } else {
        res.end();
      }
    } catch (err: any) {
      if (err.name === 'NoSuchKey' || err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
        if (!res.headersSent) {
          res.status(404).json({ error: 'Video file not found in storage' });
        }
        return;
      }
      if (err.$metadata?.httpStatusCode === 416 || err.message?.includes('RangeNotSatisfiable')) {
        if (!res.headersSent) {
          res.status(416).json({ error: 'Requested range not satisfiable' });
        }
        return;
      }
      logger.error('[R2 Storage] Stream error', { filename, error: err.message });
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to stream video from storage' });
      }
    }
  }
}

/**
 * Cloud Object Storage Provider Adapter (S3 / Cloudflare R2 / GCS Compatible)
 * Preserved for backward compatibility with S3 / GCS configurations.
 */
export class CloudObjectStorageProvider implements IStorageProvider {
  readonly providerType: 's3' | 'gcs';

  getProviderName(): string {
    return this.providerType;
  }
  private r2Provider?: R2StorageProvider;
  private fallbackLocal: LocalStorageProvider;
  private bucketName: string;
  private endpoint?: string;
  private cdnDomain?: string;

  constructor(type: 's3' | 'gcs', config?: Partial<StorageProviderConfig>) {
    this.providerType = type;
    this.bucketName = config?.bucketName || process.env.R2_BUCKET_NAME || process.env.STORAGE_BUCKET || 'chenlla-media-bucket';
    this.endpoint = config?.endpoint || process.env.STORAGE_ENDPOINT;
    this.cdnDomain = config?.cdnDomain || process.env.R2_PUBLIC_URL || process.env.STORAGE_CDN_DOMAIN;
    this.fallbackLocal = new LocalStorageProvider();

    const accountId = process.env.R2_ACCOUNT_ID || 'chenlla-account';
    const accessKeyId = process.env.R2_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;

    if (accessKeyId && secretAccessKey) {
      this.r2Provider = new R2StorageProvider({
        accountId,
        accessKeyId,
        secretAccessKey,
        bucketName: this.bucketName,
        endpoint: this.endpoint,
        publicUrl: this.cdnDomain
      });
    }
  }

  init(): void {
    if (this.r2Provider) {
      this.r2Provider.init();
    } else {
      this.fallbackLocal.init();
    }
    logger.info(`CloudObjectStorageProvider (${this.providerType.toUpperCase()}) configured with bucket: ${this.bucketName}`);
  }

  isAvailable(): boolean {
    return this.r2Provider ? this.r2Provider.isAvailable() : this.fallbackLocal.isAvailable();
  }

  getVideoDiskPath(filename: string): string | null {
    return this.fallbackLocal.getVideoDiskPath(filename);
  }

  getPublicVideoUrl(filename: string, isPrivate = false): string {
    if (this.r2Provider) {
      return this.r2Provider.getPublicVideoUrl(filename, isPrivate);
    }
    if (this.cdnDomain && !isPrivate) {
      return `https://${this.cdnDomain}/videos/${path.basename(filename)}`;
    }
    return this.fallbackLocal.getPublicVideoUrl(filename, isPrivate);
  }

  getPublicThumbnailUrl(filename: string): string {
    if (this.r2Provider) {
      return this.r2Provider.getPublicThumbnailUrl(filename);
    }
    if (this.cdnDomain) {
      return `https://${this.cdnDomain}/thumbnails/${path.basename(filename)}`;
    }
    return this.fallbackLocal.getPublicThumbnailUrl(filename);
  }

  getPublicImageUrl(filename: string): string {
    if (this.r2Provider) {
      return this.r2Provider.getPublicImageUrl(filename);
    }
    if (this.cdnDomain) {
      return `https://${this.cdnDomain}/images/${path.basename(filename)}`;
    }
    return this.fallbackLocal.getPublicImageUrl(filename);
  }

  async deleteVideo(filename: string): Promise<boolean> {
    if (this.r2Provider) {
      return this.r2Provider.deleteVideo(filename);
    }
    return this.fallbackLocal.deleteVideo(filename);
  }

  async deleteThumbnail(filename: string): Promise<boolean> {
    if (this.r2Provider) {
      return this.r2Provider.deleteThumbnail(filename);
    }
    return this.fallbackLocal.deleteThumbnail(filename);
  }

  async deleteImage(filename: string): Promise<boolean> {
    if (this.r2Provider) {
      return this.r2Provider.deleteImage(filename);
    }
    return this.fallbackLocal.deleteImage(filename);
  }

  async streamVideo(filename: string, req: Request, res: Response): Promise<void> {
    if (this.r2Provider) {
      return this.r2Provider.streamVideo(filename, req, res);
    }
    this.fallbackLocal.streamVideo(filename, req, res);
  }

  async uploadObject(key: string, body: Buffer | Uint8Array | Readable | string, contentType: string, isPrivate = false) {
    if (this.r2Provider) {
      return this.r2Provider.uploadObject(key, body, contentType, isPrivate);
    }
    return this.fallbackLocal.uploadObject(key, body, contentType);
  }

  async uploadLocalFile(localPath: string, key: string, contentType: string, isPrivate = false) {
    if (this.r2Provider) {
      return this.r2Provider.uploadLocalFile(localPath, key, contentType, isPrivate);
    }
    return this.fallbackLocal.uploadLocalFile(localPath, key, contentType);
  }

  async downloadObject(key: string, range?: string) {
    if (this.r2Provider) {
      return this.r2Provider.downloadObject(key, range);
    }
    throw new Error('downloadObject not supported in unconfigured cloud provider');
  }

  async checkObjectExists(key: string): Promise<boolean> {
    if (this.r2Provider) {
      return this.r2Provider.checkObjectExists(key);
    }
    return this.fallbackLocal.checkObjectExists(key);
  }

  async deleteObject(key: string): Promise<boolean> {
    if (this.r2Provider) {
      return this.r2Provider.deleteObject(key);
    }
    return this.fallbackLocal.deleteObject(key);
  }

  async getSignedDownloadUrl(key: string, expiresInSeconds = 900): Promise<string> {
    if (this.r2Provider) {
      return this.r2Provider.getSignedDownloadUrl(key, expiresInSeconds);
    }
    return this.fallbackLocal.getSignedDownloadUrl(key);
  }

  async getSignedUploadUrl(key: string, contentType: string, expiresInSeconds = 900): Promise<string> {
    if (this.r2Provider) {
      return this.r2Provider.getSignedUploadUrl(key, contentType, expiresInSeconds);
    }
    return this.fallbackLocal.getSignedUploadUrl();
  }
}

/**
 * Storage Provider Factory
 * Dynamically resolves provider based on STORAGE_PROVIDER environment variable.
 */
export function createStorageProvider(): IStorageProvider {
  const provider = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();

  if (provider === 'r2') {
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;
    const bucketName = process.env.R2_BUCKET_NAME || process.env.STORAGE_BUCKET;
    const publicUrl = process.env.R2_PUBLIC_URL || process.env.STORAGE_CDN_DOMAIN;
    const endpoint = process.env.STORAGE_ENDPOINT;

    // Strict validation: never silently claim R2 is active without credentials
    if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
      const missing: string[] = [];
      if (!accountId) missing.push('R2_ACCOUNT_ID');
      if (!accessKeyId) missing.push('R2_ACCESS_KEY_ID (or AWS_ACCESS_KEY_ID)');
      if (!secretAccessKey) missing.push('R2_SECRET_ACCESS_KEY (or AWS_SECRET_ACCESS_KEY)');
      if (!bucketName) missing.push('R2_BUCKET_NAME (or STORAGE_BUCKET)');

      const errMsg = `Cloudflare R2 configuration error: Missing required credentials (${missing.join(', ')}). Set credentials or use STORAGE_PROVIDER=local.`;
      logger.error(errMsg);
      throw new Error(errMsg);
    }

    return new R2StorageProvider({
      accountId,
      accessKeyId,
      secretAccessKey,
      bucketName,
      publicUrl,
      endpoint
    });
  }

  if (provider === 's3') {
    return new CloudObjectStorageProvider('s3');
  }

  if (provider === 'gcs') {
    return new CloudObjectStorageProvider('gcs');
  }

  return new LocalStorageProvider();
}

export const activeStorageProvider = createStorageProvider();
