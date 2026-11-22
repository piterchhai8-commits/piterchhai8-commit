import fs from 'fs';
import path from 'path';
import fetch from 'node-fetch';

const BASE_URL = process.env.TEST_URL || 'http://localhost:3000';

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

  // 4. End-to-End API upload execution
  console.log('\n--- 4. END-TO-END CREATOR UPLOAD WORKFLOW ---');
  const timestamp = Date.now();
  const regEmail = `uploader_${timestamp}@chenlla.test`;
  const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Regression Creator', email: regEmail, password: 'Password123!', handle: `upl_${timestamp}` })
  });
  const regData = await regRes.json() as any;
  const token = regData.token;

  await fetch(`${BASE_URL}/api/auth/become-creator`, {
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
    Buffer.from('dummy-video-binary-data'),
    Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
  ]);

  const uploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`
    },
    body: payload
  });

  const uploadData = await uploadRes.json() as any;
  assert('API', 'Upload API returns 201 Created with valid video object', uploadRes.status === 201 && uploadData.video && uploadData.video.title === 'Regression Test Video');

  console.log('\n====================================================');
  console.log(`REGRESSION TEST RESULTS: ${passed} passed, ${failed} failed`);
  console.log('====================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runRegressionTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
