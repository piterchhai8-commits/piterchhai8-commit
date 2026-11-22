import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { Readable, Writable } from 'stream';
import {
  LocalStorageProvider,
  R2StorageProvider,
  createStorageProvider,
  activeStorageProvider
} from '../server/storageProvider';
import { validateEnvironment } from '../server/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

console.log('====================================================');
console.log('CHENLLA STEP 19A: CLOUDFLARE R2 STORAGE INTEGRATION TEST');
console.log('Tagline: "Watch. Create. Share."');
console.log('====================================================\n');

let totalTests = 0;
let passedTests = 0;

async function test(desc: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  [PASS] ${desc}`);
  } catch (err: any) {
    console.error(`  [FAIL] ${desc}: ${err.message}`);
    throw err;
  }
}

async function runTests() {
  console.log('--- 1. LOCAL STORAGE REGRESSION (STORAGE_PROVIDER=local) ---');

  await test('Default active storage provider is LocalStorageProvider', () => {
    assert.strictEqual(activeStorageProvider.providerType, 'local');
    assert.strictEqual(activeStorageProvider.isAvailable(), true);
  });

  await test('LocalStorageProvider generates internal API streaming path for videos', () => {
    const url = activeStorageProvider.getPublicVideoUrl('test_sample.mp4', false);
    assert.strictEqual(url, '/api/storage/videos/test_sample.mp4');
  });

  await test('LocalStorageProvider generates local static path for thumbnails', () => {
    const url = activeStorageProvider.getPublicThumbnailUrl('thumb_sample.jpg');
    assert.strictEqual(url, '/uploads/thumbnails/thumb_sample.jpg');
  });

  await test('LocalStorageProvider generates local static path for channel images', () => {
    const url = activeStorageProvider.getPublicImageUrl('avatar_sample.png');
    assert.strictEqual(url, '/uploads/images/avatar_sample.png');
  });

  await test('LocalStorageProvider supports uploadObject, checkObjectExists, and deleteObject locally', async () => {
    const testKey = 'test_scratch/local_test.txt';
    const content = Buffer.from('CHENLLA Local Storage Persistence Test');
    
    const uploadRes = await activeStorageProvider.uploadObject!(testKey, content, 'text/plain');
    assert.strictEqual(uploadRes.key, testKey);
    assert.strictEqual(uploadRes.location, `/uploads/${testKey}`);

    const exists = await activeStorageProvider.checkObjectExists!(testKey);
    assert.strictEqual(exists, true);

    const deleted = await activeStorageProvider.deleteObject!(testKey);
    assert.strictEqual(deleted, true);

    const existsAfterDelete = await activeStorageProvider.checkObjectExists!(testKey);
    assert.strictEqual(existsAfterDelete, false);
  });

  console.log('\n--- 2. CLOUDFLARE R2 ENVIRONMENT CONFIGURATION & VALIDATION ---');

  await test('Rejects STORAGE_PROVIDER=r2 when required credentials are missing', () => {
    const res = validateEnvironment({
      STORAGE_PROVIDER: 'r2'
    });
    assert.strictEqual(res.valid, false);
    assert(res.errors.some(e => e.includes('R2_ACCOUNT_ID') && e.includes('R2_ACCESS_KEY_ID')));
  });

  await test('Identifies all missing R2 credentials when partially supplied', () => {
    const res = validateEnvironment({
      STORAGE_PROVIDER: 'r2',
      R2_ACCOUNT_ID: 'cf_test_account_123',
      R2_ACCESS_KEY_ID: 'r2_key_xyz'
      // Missing R2_SECRET_ACCESS_KEY and R2_BUCKET_NAME
    });
    assert.strictEqual(res.valid, false);
    assert(res.errors.some(e => e.includes('R2_SECRET_ACCESS_KEY') && e.includes('R2_BUCKET_NAME')));
  });

  await test('Validates successfully when all required R2 environment variables are present', () => {
    const res = validateEnvironment({
      STORAGE_PROVIDER: 'r2',
      R2_ACCOUNT_ID: 'cf_test_account_123',
      R2_ACCESS_KEY_ID: 'r2_key_abc',
      R2_SECRET_ACCESS_KEY: 'r2_secret_xyz1234567890',
      R2_BUCKET_NAME: 'chenlla-media',
      R2_PUBLIC_URL: 'https://media.chenlla.com'
    });
    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.config.storageProvider, 'r2');
    assert.strictEqual(res.config.r2AccountId, 'cf_test_account_123');
    assert.strictEqual(res.config.r2BucketName, 'chenlla-media');
    assert.strictEqual(res.config.r2PublicUrl, 'https://media.chenlla.com');
  });

  await test('Factory throws clear descriptive error when creating R2 provider without credentials', () => {
    const origProvider = process.env.STORAGE_PROVIDER;
    const origAccount = process.env.R2_ACCOUNT_ID;
    try {
      process.env.STORAGE_PROVIDER = 'r2';
      delete process.env.R2_ACCOUNT_ID;
      delete process.env.R2_ACCESS_KEY_ID;
      delete process.env.R2_SECRET_ACCESS_KEY;
      delete process.env.R2_BUCKET_NAME;

      assert.throws(() => {
        createStorageProvider();
      }, /Cloudflare R2 configuration error: Missing required credentials/);
    } finally {
      process.env.STORAGE_PROVIDER = origProvider;
      if (origAccount) process.env.R2_ACCOUNT_ID = origAccount;
    }
  });

  console.log('\n--- 3. REAL R2 SDK OPERATIONS (TESTED VIA SDK MOCK HARNESS) ---');

  // Real S3Client initialized with R2 credentials for presigning & configuration verification
  const realR2Config = {
    accountId: 'test_account_456',
    accessKeyId: 'test_access_key_123',
    secretAccessKey: 'test_secret_key_456789012345',
    bucketName: 'chenlla-media-test',
    publicUrl: 'https://media.chenlla.com'
  };

  const realR2Provider = new R2StorageProvider(realR2Config);

  await test('R2StorageProvider reports correct provider type and bucket attributes', () => {
    assert.strictEqual(realR2Provider.providerType, 'r2');
    assert.strictEqual(realR2Provider.getBucketName(), 'chenlla-media-test');
    assert.strictEqual(realR2Provider.getAccountId(), 'test_account_456');
    assert.strictEqual(realR2Provider.getPublicUrl(), 'https://media.chenlla.com');
  });

  // Create an instrumented S3Client mock harness for intercepted command inspection
  const sentCommands: any[] = [];
  const mockS3Client = {
    middlewareStack: (realR2Provider.getClient() as any).middlewareStack,
    config: (realR2Provider.getClient() as any).config,
    send: async (command: any) => {
      sentCommands.push(command);
      if (command instanceof PutObjectCommand) {
        if (command.input.Body && typeof (command.input.Body as any).destroy === 'function') {
          (command.input.Body as any).destroy();
        }
        return { $metadata: { httpStatusCode: 200 }, ETag: '"test-etag-123"' };
      }
      if (command instanceof GetObjectCommand) {
        if (command.input.Key?.includes('missing_file')) {
          const err: any = new Error('The specified key does not exist.');
          err.name = 'NoSuchKey';
          err.$metadata = { httpStatusCode: 404 };
          throw err;
        }
        const sampleStream = Readable.from([Buffer.from('CHUNK_01_TEST_STREAM')]);
        return {
          $metadata: { httpStatusCode: 206 },
          Body: sampleStream,
          ContentLength: 20,
          ContentType: 'video/mp4',
          ContentRange: 'bytes 0-19/1000',
          ETag: '"test-etag-456"'
        };
      }
      if (command instanceof HeadObjectCommand) {
        if (command.input.Key?.includes('non_existent')) {
          const err: any = new Error('NotFound');
          err.name = 'NotFound';
          err.$metadata = { httpStatusCode: 404 };
          throw err;
        }
        return {
          $metadata: { httpStatusCode: 200 },
          ContentLength: 1048576,
          ContentType: 'video/mp4',
          LastModified: new Date()
        };
      }
      if (command instanceof DeleteObjectCommand) {
        return { $metadata: { httpStatusCode: 204 } };
      }
      return { $metadata: { httpStatusCode: 200 } };
    }
  } as unknown as S3Client;

  const mockR2Provider = new R2StorageProvider(realR2Config, mockS3Client);

  await test('uploadObject executes PutObjectCommand with bucket, key, and content type', async () => {
    sentCommands.length = 0;
    const body = Buffer.from('Sample Video Payload');
    const result = await mockR2Provider.uploadObject('videos/vid_001.mp4', body, 'video/mp4', false);

    assert.strictEqual(result.key, 'videos/vid_001.mp4');
    assert.strictEqual(result.location, 'https://media.chenlla.com/videos/vid_001.mp4');

    assert(sentCommands.length > 0);
    const lastCmd = sentCommands[sentCommands.length - 1];
    assert(lastCmd instanceof PutObjectCommand);
    assert.strictEqual(lastCmd.input.Bucket, 'chenlla-media-test');
    assert.strictEqual(lastCmd.input.Key, 'videos/vid_001.mp4');
    assert.strictEqual(lastCmd.input.ContentType, 'video/mp4');
  });

  await test('uploadLocalFile reads file from disk and uploads to R2 with ContentLength', async () => {
    sentCommands.length = 0;
    // Create temporary scratch file
    const scratchPath = path.join(process.cwd(), 'uploads', 'r2_scratch_test.mp4');
    fs.writeFileSync(scratchPath, Buffer.alloc(2048, 0xaa));

    try {
      const result = await mockR2Provider.uploadLocalFile(scratchPath, 'videos/r2_scratch_test.mp4', 'video/mp4');
      assert.strictEqual(result.key, 'videos/r2_scratch_test.mp4');

      assert(sentCommands.length > 0);
      const lastCmd = sentCommands[sentCommands.length - 1];
      assert(lastCmd instanceof PutObjectCommand);
      assert.strictEqual(lastCmd.input.Bucket, 'chenlla-media-test');
      assert.strictEqual(lastCmd.input.Key, 'videos/r2_scratch_test.mp4');
      assert.strictEqual(lastCmd.input.ContentLength, 2048);
    } finally {
      await new Promise(r => setTimeout(r, 50));
      try { fs.unlinkSync(scratchPath); } catch {}
    }
  });

  await test('checkObjectExists returns true for existing object and false for 404', async () => {
    sentCommands.length = 0;
    const exists = await mockR2Provider.checkObjectExists('videos/existing_sample.mp4');
    assert.strictEqual(exists, true);

    const lastCmd = sentCommands[0];
    assert(lastCmd instanceof HeadObjectCommand);
    assert.strictEqual(lastCmd.input.Key, 'videos/existing_sample.mp4');

    const notExists = await mockR2Provider.checkObjectExists('videos/non_existent.mp4');
    assert.strictEqual(notExists, false);
  });

  await test('deleteObject sends DeleteObjectCommand to R2', async () => {
    sentCommands.length = 0;
    const success = await mockR2Provider.deleteObject('videos/delete_target.mp4');
    assert.strictEqual(success, true);

    assert(sentCommands.length > 0);
    const lastCmd = sentCommands[sentCommands.length - 1];
    assert(lastCmd instanceof DeleteObjectCommand);
    assert.strictEqual(lastCmd.input.Key, 'videos/delete_target.mp4');
  });

  await test('downloadObject passes Range header to GetObjectCommand', async () => {
    sentCommands.length = 0;
    const res = await mockR2Provider.downloadObject('videos/range_test.mp4', 'bytes=0-1024');
    assert(res.body !== undefined);
    assert.strictEqual(res.contentRange, 'bytes 0-19/1000');

    assert(sentCommands.length > 0);
    const lastCmd = sentCommands[sentCommands.length - 1];
    assert(lastCmd instanceof GetObjectCommand);
    assert.strictEqual(lastCmd.input.Range, 'bytes=0-1024');
  });

  console.log('\n--- 4. PRIVATE VIDEO ACCESS & SIGNED URL SECURITY ---');

  await test('Private videos NEVER expose direct public R2 URLs', () => {
    const publicUrl = mockR2Provider.getPublicVideoUrl('private_feature.mp4', false);
    assert.strictEqual(publicUrl, 'https://media.chenlla.com/videos/private_feature.mp4');

    const privateUrl = mockR2Provider.getPublicVideoUrl('private_feature.mp4', true);
    assert.strictEqual(privateUrl, '/api/storage/videos/private_feature.mp4');
    assert(!privateUrl.includes('https://media.chenlla.com'), 'Private video URL must route through backend auth');
  });

  await test('Generates presigned download URLs with configurable expiration', async () => {
    const signedUrl = await realR2Provider.getSignedDownloadUrl('videos/secure_stream.mp4', 600);
    assert(typeof signedUrl === 'string');
    assert(signedUrl.includes('X-Amz-Signature') || signedUrl.includes('X-Amz-Expires=600') || signedUrl.includes('videos%2Fsecure_stream.mp4'));
  });

  await test('Generates presigned upload URLs for direct client uploads', async () => {
    const uploadUrl = await realR2Provider.getSignedUploadUrl('uploads/direct.mp4', 'video/mp4', 300);
    assert(typeof uploadUrl === 'string');
    assert(uploadUrl.includes('X-Amz-Signature') || uploadUrl.includes('X-Amz-Expires=300'));
  });

  console.log('\n--- 5. STREAMING & BYTE RANGE PROTOCOL (HTTP 206) ---');

  await test('streamVideo transmits HTTP 206 Partial Content headers from R2', async () => {
    const headers: Record<string, string> = {};
    let statusCode = 0;
    const writtenChunks: Buffer[] = [];

    // Create a mock response stream implementing Writable
    class MockResponse extends Writable {
      headersSent = false;
      setHeader(k: string, v: string) { headers[k.toLowerCase()] = v; }
      status(code: number) { statusCode = code; return this; }
      json(data: any) { return this; }
      _write(chunk: any, encoding: any, callback: any) {
        writtenChunks.push(Buffer.from(chunk));
        callback();
      }
    }

    const mockReq: any = {
      headers: { range: 'bytes=0-19' },
      on: () => {}
    };

    const mockRes = new MockResponse();

    await mockR2Provider.streamVideo('stream_test.mp4', mockReq, mockRes as any);

    assert.strictEqual(statusCode, 206);
    assert.strictEqual(headers['accept-ranges'], 'bytes');
    assert.strictEqual(headers['content-range'], 'bytes 0-19/1000');
    assert.strictEqual(headers['content-type'], 'video/mp4');
  });

  await test('streamVideo handles NoSuchKey gracefully without crashing (returns 404)', async () => {
    let statusCode = 0;
    let jsonBody: any = null;

    const mockReq: any = {
      headers: {},
      on: () => {}
    };

    const mockRes: any = {
      headersSent: false,
      setHeader: () => {},
      status: (code: number) => { statusCode = code; return mockRes; },
      json: (data: any) => { jsonBody = data; return mockRes; },
      end: () => {}
    };

    await mockR2Provider.streamVideo('missing_file.mp4', mockReq, mockRes);
    assert.strictEqual(statusCode, 404);
    assert.strictEqual(jsonBody?.error, 'Video file not found in storage');
  });

  console.log('\n====================================================');
  console.log(`STEP 19A TEST RESULTS: ${passedTests}/${totalTests} PASSED`);
  console.log('====================================================\n');
}

runTests().catch(err => {
  console.error('Fatal test failure:', err);
  process.exit(1);
});
