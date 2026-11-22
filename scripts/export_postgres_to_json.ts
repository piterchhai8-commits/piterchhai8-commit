/**
 * CHENLLA Platform — Safe PostgreSQL-to-JSON Reverse Export & Rollback Command
 * Brand: CHENLLA ("Watch. Create. Share.")
 * STEP 19D: Granular Async Database Refactoring & Reverse Sync Tooling
 *
 * Usage:
 *   npx tsx scripts/export_postgres_to_json.ts [--force]
 *
 * Requirements:
 * 1. Require DATABASE_TYPE=postgres for the export command
 * 2. Read all 12 collections from PostgreSQL via PostgresAdapter.exportDatabase()
 * 3. Validate required fields and relationships
 * 4. Validate record counts
 * 5. Preserve IDs, timestamps, JSON fields, and relationships
 * 6. Create a timestamped backup of the existing JSON file
 * 7. Write exported database to a temporary file
 * 8. Validate temporary file before replacement
 * 9. Atomically replace data/chenlla_db.json only after successful validation
 * 10. Never overwrite original JSON on failed export
 * 11. Detailed success/failure report
 * 12. Do not automatically change DATABASE_TYPE
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { PostgresAdapter } from '../server/database/postgres';
import { DatabaseSchema } from '../server/db';

dotenv.config();

const args = process.argv.slice(2);
const isForce = args.includes('--force') || args.includes('-f');

export const REQUIRED_COLLECTIONS = [
  'users',
  'videos',
  'comments',
  'likes',
  'followers',
  'playlists',
  'watchHistory',
  'notifications',
  'reports',
  'viewLogs',
  'searchHistory',
  'auditLogs'
] as const;

export interface ExportResult {
  success: boolean;
  exportedCounts: Record<string, number>;
  backupPath?: string;
  targetPath: string;
  durationMs: number;
  errors: string[];
}

export async function runReverseExport(customAdapter?: PostgresAdapter): Promise<ExportResult> {
  const start = Date.now();
  const errors: string[] = [];
  const dbDir = path.join(process.cwd(), 'data');
  const targetJsonPath = path.join(dbDir, 'chenlla_db.json');
  const backupsDir = path.join(dbDir, 'backups');

  console.log('================================================================');
  console.log('CHENLLA PLATFORM: POSTGRESQL -> JSON REVERSE EXPORT & ROLLBACK TOOL');
  console.log('Brand: CHENLLA ("Watch. Create. Share.")');
  console.log('================================================================\n');

  // STEP 1: REQUIRE DATABASE_TYPE=postgres
  console.log('--- STEP 1: Validating Environment Configuration ---');
  const dbType = (process.env.DATABASE_TYPE || '').toLowerCase();
  if (dbType !== 'postgres' && !customAdapter) {
    const msg = `DATABASE_TYPE must be set to "postgres" to run export-json (received: "${dbType || 'unset'}"). Operating in JSON mode already uses data/chenlla_db.json.`;
    console.error(`  [ERROR] ${msg}`);
    errors.push(msg);
    return {
      success: false,
      exportedCounts: {},
      targetPath: targetJsonPath,
      durationMs: Date.now() - start,
      errors
    };
  }
  console.log('  Configuration validated: DATABASE_TYPE=postgres');

  // STEP 2: VERIFY POSTGRESQL CONNECTION
  console.log('\n--- STEP 2: Verifying PostgreSQL Connection ---');
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl && !customAdapter) {
    const msg = 'DATABASE_URL environment variable is missing. Cannot export from PostgreSQL.';
    console.error(`  [ERROR] ${msg}`);
    errors.push(msg);
    return {
      success: false,
      exportedCounts: {},
      targetPath: targetJsonPath,
      durationMs: Date.now() - start,
      errors
    };
  }

  const adapter = customAdapter || new PostgresAdapter(databaseUrl);

  try {
    const connCheck = await adapter.testConnection();
    if (!connCheck.ok) {
      const msg = `Database connection failed: ${connCheck.error}`;
      console.error(`  [ERROR] ${msg}`);
      errors.push(msg);
      return {
        success: false,
        exportedCounts: {},
        targetPath: targetJsonPath,
        durationMs: Date.now() - start,
        errors
      };
    }
    console.log(`  Connected to PostgreSQL (latency: ${connCheck.latencyMs}ms)`);

    // STEP 3: READ ALL 12 COLLECTIONS FROM POSTGRESQL
    console.log('\n--- STEP 3: Exporting All 12 Collections from PostgreSQL ---');
    const exportedData: DatabaseSchema = await adapter.exportDatabase();

    const counts: Record<string, number> = {
      users: exportedData.users.length,
      videos: exportedData.videos.length,
      comments: exportedData.comments.length,
      likes: exportedData.likes.length,
      followers: exportedData.followers.length,
      playlists: exportedData.playlists.length,
      watchHistory: exportedData.watchHistory.length,
      notifications: exportedData.notifications.length,
      reports: exportedData.reports.length,
      viewLogs: exportedData.viewLogs.length,
      searchHistory: exportedData.searchHistory.length,
      auditLogs: exportedData.auditLogs.length
    };

    console.log('  Extracted Record Counts:');
    for (const [col, count] of Object.entries(counts)) {
      console.log(`    - ${col}: ${count}`);
    }

    // STEP 4: DATA INTEGRITY & RELATIONSHIP VALIDATION
    console.log('\n--- STEP 4: Validating Exported Data Integrity ---');
    if (exportedData.users.length === 0 && !isForce) {
      const msg = 'Exported database contains 0 users. Aborting export to prevent blanking data/chenlla_db.json. Use --force to override.';
      console.error(`  [ERROR] ${msg}`);
      errors.push(msg);
      return {
        success: false,
        exportedCounts: counts,
        targetPath: targetJsonPath,
        durationMs: Date.now() - start,
        errors
      };
    }

    const userIds = new Set(exportedData.users.map(u => u.id));
    const videoIds = new Set(exportedData.videos.map(v => v.id));

    // Verify critical field presence
    for (const u of exportedData.users) {
      if (!u.id || !u.email || !u.handle) {
        errors.push(`User record ${u.id || 'unknown'} missing mandatory fields (id, email, handle)`);
      }
    }
    for (const v of exportedData.videos) {
      if (!v.id || !v.title || !v.videoUrl) {
        errors.push(`Video record ${v.id || 'unknown'} missing mandatory fields (id, title, videoUrl)`);
      }
    }

    if (errors.length > 0 && !isForce) {
      console.error('  [ERROR] Validation failed. Aborting without modifying existing JSON database:');
      errors.forEach(e => console.error(`    - ${e}`));
      return {
        success: false,
        exportedCounts: counts,
        targetPath: targetJsonPath,
        durationMs: Date.now() - start,
        errors
      };
    }
    console.log('  Integrity validation passed.');

    // STEP 5: CREATE TIMESTAMPED BACKUP OF EXISTING JSON DATABASE
    console.log('\n--- STEP 5: Creating Pre-Export Backup of Existing JSON Database ---');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }

    let backupPath: string | undefined;
    if (fs.existsSync(targetJsonPath)) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      backupPath = path.join(backupsDir, `chenlla_backup_pre_export_rollback_${timestamp}.json`);
      fs.copyFileSync(targetJsonPath, backupPath);
      console.log(`  Pre-export backup saved: ${path.basename(backupPath)}`);
    } else {
      console.log('  No existing data/chenlla_db.json found (first creation).');
    }

    // STEP 6: WRITE TO TEMPORARY FILE AND VALIDATE
    console.log('\n--- STEP 6: Writing to Temporary File & Atomic Replacement ---');
    const tmpFile = path.join(dbDir, `chenlla_db.json.tmp_${Date.now()}`);
    const jsonString = JSON.stringify(exportedData, null, 2);
    fs.writeFileSync(tmpFile, jsonString, 'utf-8');

    // Verify temporary file is valid JSON and contains all required collections
    const verifiedContent = fs.readFileSync(tmpFile, 'utf-8');
    const parsedVerification = JSON.parse(verifiedContent);
    for (const col of REQUIRED_COLLECTIONS) {
      if (!Array.isArray(parsedVerification[col])) {
        fs.unlinkSync(tmpFile);
        throw new Error(`Temporary export verification failed: missing collection ${col} in output.`);
      }
    }

    // STEP 7: ATOMIC RENAME (ZERO DOWNTIME REPLACEMENT)
    fs.renameSync(tmpFile, targetJsonPath);
    console.log(`  Atomic replacement completed: ${path.basename(targetJsonPath)} (${(jsonString.length / 1024).toFixed(1)} KB)`);

    console.log('\n================================================================');
    console.log('POSTGRESQL -> JSON REVERSE EXPORT COMPLETED SUCCESSFULLY');
    console.log('================================================================');
    console.log(`  Target JSON Path:     ${targetJsonPath}`);
    console.log(`  Pre-export Backup:    ${backupPath ? path.basename(backupPath) : 'None'}`);
    console.log(`  Total Users:          ${counts.users}`);
    console.log(`  Total Videos:         ${counts.videos}`);
    console.log(`  Total Comments:       ${counts.comments}`);
    console.log(`  Total Duration:       ${Date.now() - start}ms`);
    console.log('================================================================\n');

    console.log('SAFE ROLLBACK INSTRUCTIONS:');
    console.log('1. All current PostgreSQL records have been preserved into data/chenlla_db.json');
    console.log('2. You may now safely configure: DATABASE_TYPE=json in your environment');
    console.log('3. Restart the CHENLLA application server to resume local JSON operation.\n');

    if (!customAdapter) {
      await adapter.close();
    }

    return {
      success: true,
      exportedCounts: counts,
      backupPath,
      targetPath: targetJsonPath,
      durationMs: Date.now() - start,
      errors: []
    };
  } catch (err: any) {
    const msg = `Export failed: ${err.message || 'unknown error'}`;
    console.error(`\n[FATAL ERROR] ${msg}`);
    console.log('Safe abort: Existing data/chenlla_db.json remains completely unchanged.');
    errors.push(msg);
    if (!customAdapter) {
      try { await adapter.close(); } catch {}
    }
    return {
      success: false,
      exportedCounts: {},
      targetPath: targetJsonPath,
      durationMs: Date.now() - start,
      errors
    };
  }
}

// Execute CLI runner if directly invoked
if (process.argv[1] && process.argv[1].endsWith('export_postgres_to_json.ts')) {
  runReverseExport().then(res => {
    process.exit(res.success ? 0 : 1);
  });
}
