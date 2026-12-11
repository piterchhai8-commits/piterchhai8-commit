import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn, ChildProcess } from 'child_process';
import fetch from 'node-fetch';

const EXPLICIT_TEST_URL = process.env.TEST_URL;

let passed = 0;
let failed = 0;

function assert(category: string, name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  [PASS] ${name}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${name}${detail ? ` -> ${detail}` : ''}`);
    failed++;
  }
}

function buildValidMp4Buffer(size = 2048): Buffer {
  const buf = Buffer.alloc(size, 0x00);
  buf.writeUInt32BE(24, 0);
  buf.write('ftyp', 4, 'ascii');
  buf.write('isom', 8, 'ascii');
  buf.writeUInt32BE(512, 12);
  buf.write('isom', 16, 'ascii');
  buf.write('iso2', 20, 'ascii');
  return buf;
}

async function waitForServer(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Isolated server at ${url} did not become ready within ${timeoutMs}ms`);
}

function spawnIsolatedServer(port: number, dataDir: string, uploadsDir: string): ChildProcess {
  const cleanEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) cleanEnv[k] = v;
  }
  const tsxBin = path.resolve(process.cwd(), 'node_modules/.bin/tsx');
  return spawn(tsxBin, ['server.ts'], {
    cwd: process.cwd(),
    detached: true,
    env: {
      ...cleanEnv,
      NODE_ENV: 'development',
      PORT: String(port),
      DEFAULT_APP_PORT: String(port),
      DATA_DIR: dataDir,
      UPLOADS_DIR: uploadsDir,
      DATABASE_TYPE: 'json',
      STORAGE_PROVIDER: 'local'
    },
    stdio: 'ignore'
  });
}

async function stopIsolatedServer(proc: ChildProcess | null): Promise<void> {
  if (!proc || proc.pid === undefined) return;
  try {
    process.kill(-proc.pid, 'SIGTERM');
  } catch {
    try {
      proc.kill('SIGTERM');
    } catch {}
  }
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    proc.once('exit', done);
    setTimeout(() => {
      if (!settled && proc.pid !== undefined) {
        try {
          process.kill(-proc.pid, 'SIGKILL');
        } catch {
          try {
            proc.kill('SIGKILL');
          } catch {}
        }
      }
      done();
    }, 1000);
  });
}

async function runRegressionTests() {
  console.log('====================================================');
  console.log('CHENLLA: CREATOR STUDIO UPLOAD BUTTON REGRESSION TEST');
  console.log('====================================================\n');

  // 1. Static AST / Code Inspection of CreatorStudioView.tsx
  console.log('--- 1. CREATOR STUDIO UPLOAD BUTTON & REF VALIDATION ---');
  const studioFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CreatorStudioView.tsx'), 'utf-8');

  assert('Studio', 'Imports useRef from react', /import\s+React,\s*\{[^}]*useRef[^}]*\}\s*from\s*'react';/.test(studioFile));
  assert('Studio', 'Defines fileInputRef using useRef<HTMLInputElement>', /const\s+fileInputRef\s*=\s*useRef<HTMLInputElement>\(null\);/.test(studioFile));
  assert('Studio', 'Defines handleUploadClick handler', /const\s+handleUploadClick\s*=/.test(studioFile));
  assert('Studio', 'handleUploadClick invokes fileInputRef.current.click()', /fileInputRef\.current\.click\(\)/.test(studioFile));
  assert('Studio', 'Renders hidden file input with fileInputRef', /ref=\{fileInputRef\}/.test(studioFile));
  assert('Studio', 'File input has accept="video/*"', /accept="video\/\*"/.test(studioFile));
  assert('Studio', 'File input has onChange handler', /onChange=\{handleFileInputChange\}/.test(studioFile));
  assert('Studio', 'File input has id="studio-video-file-input"', /id="studio-video-file-input"/.test(studioFile));
  assert('Studio', 'studio-upload-btn is connected to handleUploadClick', /id="studio-upload-btn"[^>]*onClick=\{handleUploadClick\}/.test(studioFile));
  assert('Studio', 'Empty-state upload button connected to handleUploadClick', /onClick=\{handleUploadClick\}/.test(studioFile));
  assert('Studio', 'handleFileInputChange validates video MIME / extension', /file\.type\.startsWith\('video\/'\)/.test(studioFile));
  assert('Studio', 'handleFileInputChange validates 500MB size ceiling', /500\s*\*\s*1024\s*\*\s*1024/.test(studioFile));
  assert('Studio', 'Displays upload error alert when set', /uploadError/.test(studioFile));

  // 2. UploadModal integration
  console.log('\n--- 2. UPLOAD MODAL & FLOW CONTINUITY ---');
  const modalFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/UploadModal.tsx'), 'utf-8');
  assert('Modal', 'UploadModal accepts initialFile prop', /initialFile\?:\s*File\s*\|\s*null;/.test(modalFile));
  assert('Modal', 'UploadModal auto-populates initialFile via useEffect', /setSelectedFile\(initialFile\)/.test(modalFile));
  assert('Modal', 'UploadModal cleans up video object URL', /URL\.revokeObjectURL\(videoPreviewUrl\)/.test(modalFile));

  // 3. App.tsx wiring
  console.log('\n--- 3. APP.TSX STATE & WIRING ---');
  const appFile = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
  assert('App', 'App manages uploadInitialFile state', /const\s+\[uploadInitialFile,\s*setUploadInitialFile\]\s*=\s*useState<File\s*\|\s*null>\(null\);/.test(appFile));
  assert('App', 'handleOpenUpload accepts initialFile parameter', /handleOpenUpload\s*=\s*\(initialFile\?:\s*File\)/.test(appFile));
  assert('App', 'Passes initialFile to UploadModal', /initialFile=\{uploadInitialFile\}/.test(appFile));

  // 4. End-to-End API upload execution (isolated temporary DATA_DIR & UPLOADS_DIR)
  console.log('\n--- 4. END-TO-END CREATOR UPLOAD WORKFLOW ---');
  let tmpRoot: string | null = null;
  let serverProc: ChildProcess | null = null;
  let baseUrl = EXPLICIT_TEST_URL || '';

  try {
    if (!EXPLICIT_TEST_URL) {
      tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chenlla-upload-reg-'));
      const tmpDataDir = path.join(tmpRoot, 'data');
      const tmpUploadsDir = path.join(tmpRoot, 'uploads');
      fs.mkdirSync(tmpDataDir, { recursive: true });
      fs.mkdirSync(tmpUploadsDir, { recursive: true });

      const isolatedPort = 3197;
      baseUrl = `http://127.0.0.1:${isolatedPort}`;
      serverProc = spawnIsolatedServer(isolatedPort, tmpDataDir, tmpUploadsDir);
      await waitForServer(baseUrl);
    }

    const timestamp = Date.now();
    const regEmail = `uploader_${timestamp}@chenlla.test`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Regression Creator', email: regEmail, password: 'Password123!', handle: `upl_${timestamp}` })
    });
    const regData = (await regRes.json()) as any;
    const token = regData.token;

    await fetch(`${baseUrl}/api/auth/become-creator`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    const boundary = `----WebKitFormBoundary${Date.now()}`;
    let body = '';
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="title"\r\n\r\nRegression Test Video\r\n`;
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="description"\r\n\r\nRegression test description\r\n`;
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="category"\r\n\r\nTechnology\r\n`;
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="visibility"\r\n\r\npublic\r\n`;
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="video"; filename="test.mp4"\r\n`;
    body += `Content-Type: video/mp4\r\n\r\n`;

    const payload = Buffer.concat([
      Buffer.from(body, 'utf8'),
      buildValidMp4Buffer(2048),
      Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
    ]);

    const uploadRes = await fetch(`${baseUrl}/api/videos/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      },
      body: payload
    });

    const uploadData = (await uploadRes.json()) as any;
    assert(
      'API',
      'Upload API returns 201 Created with valid video object',
      uploadRes.status === 201 && uploadData.video && uploadData.video.title === 'Regression Test Video',
      `status=${uploadRes.status}, body=${JSON.stringify(uploadData)}`
    );
  } finally {
    await stopIsolatedServer(serverProc);
    if (tmpRoot) {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }

  console.log('\n====================================================');
  console.log(`REGRESSION TEST RESULTS: ${passed} passed, ${failed} failed`);
  console.log('====================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runRegressionTests().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
