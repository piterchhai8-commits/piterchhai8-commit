/**
 * CHENLLA Platform — Safe JSON-to-PostgreSQL Migration Command
 * Brand: CHENLLA ("Watch. Create. Share.")
 * STEP 19B: Persistent PostgreSQL Dual-Mode Integration
 *
 * Usage:
 *   npx tsx scripts/migrate_json_to_postgres.ts [--dry-run] [--force]
 *
 * Requirements:
 * - Read data/chenlla_db.json without modifying or deleting it
 * - Create a timestamped backup before migration
 * - Validate all 12 collections with foreign-key referential checks
 * - Preserve original record IDs and timestamps
 * - Atomic database transaction with automatic rollback on error
 * - Detect duplicate IDs and orphaned foreign keys
 * - Validate record counts before and after migration
 * - Repeatable and idempotent (ON CONFLICT DO UPDATE/NOTHING)
 * - Detailed migration summary report
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { PostgresAdapter } from '../server/database/postgres';
import { DatabaseSchema, dbService } from '../server/db';

dotenv.config();

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run') || args.includes('-d');
const isForce = args.includes('--force') || args.includes('-f');

async function runMigration() {
  console.log('================================================================');
  console.log('CHENLLA PLATFORM: JSON -> POSTGRESQL MIGRATION UTILITY');
  console.log('Brand: CHENLLA ("Watch. Create. Share.")');
  console.log(`Execution Mode: ${isDryRun ? 'DRY-RUN (Simulated, no changes applied)' : 'LIVE MIGRATION'}`);
  console.log('================================================================\n');

  const dbDir = path.join(process.cwd(), 'data');
  const sourceJsonPath = path.join(dbDir, 'chenlla_db.json');

  // STEP 1: VERIFY SOURCE JSON DATABASE
  console.log('--- STEP 1: Verifying Source JSON Database ---');
  if (!fs.existsSync(sourceJsonPath)) {
    console.error(`[ERROR] Source JSON database not found at: ${sourceJsonPath}`);
    process.exit(1);
  }

  const rawJson = fs.readFileSync(sourceJsonPath, 'utf-8');
  let data: DatabaseSchema;
  try {
    data = JSON.parse(rawJson);
    console.log(`  Source file verified: ${path.basename(sourceJsonPath)} (${(rawJson.length / 1024).toFixed(1)} KB)`);
  } catch (err: any) {
    console.error(`[ERROR] Failed to parse JSON database: ${err.message}`);
    process.exit(1);
  }

  // STEP 2: CREATE TIMESTAMPED PRE-MIGRATION BACKUP
  console.log('\n--- STEP 2: Creating Pre-Migration Backup ---');
  const backupsDir = path.join(dbDir, 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupsDir, `chenlla_backup_pre_postgres_migration_${timestamp}.json`);
  fs.writeFileSync(backupPath, rawJson, 'utf-8');
  console.log(`  Pre-migration snapshot saved: ${path.basename(backupPath)}`);

  // STEP 3: CHECK DATABASE CONNECTION STRING
  console.log('\n--- STEP 3: Verifying PostgreSQL Connection ---');
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('  [ERROR] DATABASE_URL environment variable is missing.');
    console.error('  Please set DATABASE_URL (e.g. from Neon / Supabase / Cloud SQL) before running migration.');
    console.error('  Example: DATABASE_URL="postgresql://user:password@ep-sample.neon.tech/chenlla?sslmode=require"');
    console.log('\n  Safe abort: Source JSON database remains completely unchanged.');
    process.exit(1);
  }

  const adapter = new PostgresAdapter(databaseUrl);

  try {
    const connCheck = await adapter.testConnection();
    if (!connCheck.ok) {
      console.error(`  [ERROR] Could not connect to PostgreSQL instance: ${connCheck.error}`);
      console.log('  Safe abort: Source JSON database remains completely unchanged.');
      process.exit(1);
    }
    console.log(`  Connected to PostgreSQL successfully (latency: ${connCheck.latencyMs}ms, server time: ${connCheck.serverTime})`);

    // STEP 4: VERIFY OR APPLY SCHEMA
    console.log('\n--- STEP 4: Verifying PostgreSQL Schema ---');
    try {
      await adapter.initSchema();
      console.log('  All 12 tables and relational indexes verified.');
    } catch (err: any) {
      console.error(`  [ERROR] Schema verification failed: ${err.message}`);
      process.exit(1);
    }

    // STEP 5: PRE-MIGRATION RECORD COUNT CHECK
    console.log('\n--- STEP 5: Inspecting Target PostgreSQL State ---');
    const preCountRes = await adapter.query<{ count: string }>(
      'SELECT (SELECT COUNT(*) FROM users) + (SELECT COUNT(*) FROM videos) + (SELECT COUNT(*) FROM comments) AS count;'
    );
    const preMigrationTotal = parseInt(preCountRes.rows[0]?.count || '0', 10);
    console.log(`  Existing target records in core tables: ${preMigrationTotal}`);

    // STEP 6: EXECUTE TRANSACTIONAL MIGRATION
    console.log(`\n--- STEP 6: Running ${isDryRun ? 'Dry-Run Simulation' : 'Transactional Migration'} ---`);
    const report = await adapter.importDatabase(data, { dryRun: isDryRun, force: isForce });

    if (!report.success) {
      console.error('  [MIGRATION FAILED] Validation errors encountered:');
      report.validationErrors.forEach(err => console.error(`    - ${err}`));
      console.log('\n  Transaction rolled back. Source JSON database remains unchanged.');
      process.exit(1);
    }

    // STEP 7: POST-MIGRATION RECORD COUNT VALIDATION (for live run)
    let postMigrationTotal = preMigrationTotal;
    if (!isDryRun) {
      const postCountRes = await adapter.query<{ count: string }>(
        'SELECT (SELECT COUNT(*) FROM users) + (SELECT COUNT(*) FROM videos) + (SELECT COUNT(*) FROM comments) AS count;'
      );
      postMigrationTotal = parseInt(postCountRes.rows[0]?.count || '0', 10);
    }

    // STEP 8: MIGRATION SUMMARY REPORT
    console.log('\n================================================================');
    console.log(`MIGRATION SUMMARY REPORT (${isDryRun ? 'DRY-RUN' : 'COMPLETED'})`);
    console.log('================================================================');
    console.log(`  Status:                     ${report.success ? 'SUCCESS' : 'FAILED'}`);
    console.log(`  Mode:                       ${isDryRun ? 'DRY-RUN (No writes applied)' : 'LIVE COMMITTED'}`);
    console.log(`  Duration:                   ${report.durationMs}ms`);
    console.log(`  Pre-migration Backup:       ${path.basename(backupPath)}`);
    console.log(`  Duplicate Keys Detected:    ${report.duplicateKeysDetected}`);
    console.log(`  Orphaned Records Cleaned:   ${report.orphanedRecordsCleaned}`);
    console.log('  ------------------------------------------------------------');
    console.log('  Collection Record Counts:');
    console.log(`    - Users:                  ${report.counts.users}`);
    console.log(`    - Videos:                 ${report.counts.videos}`);
    console.log(`    - Comments:               ${report.counts.comments}`);
    console.log(`    - Likes:                  ${report.counts.likes}`);
    console.log(`    - Followers (BONDS):      ${report.counts.followers}`);
    console.log(`    - Playlists:              ${report.counts.playlists}`);
    console.log(`    - Watch History:          ${report.counts.watchHistory}`);
    console.log(`    - Notifications:          ${report.counts.notifications}`);
    console.log(`    - Reports:                ${report.counts.reports}`);
    console.log(`    - View Logs:              ${report.counts.viewLogs}`);
    console.log(`    - Search History:         ${report.counts.searchHistory}`);
    console.log(`    - Audit Logs:             ${report.counts.auditLogs}`);
    console.log(`    - Total Records Processed:${report.counts.total}`);
    if (!isDryRun) {
      console.log(`  Post-migration Total Rows:  ${postMigrationTotal}`);
    }
    console.log('================================================================\n');

    if (isDryRun) {
      console.log('Dry run completed successfully. To execute the live migration, run:');
      console.log('  npx tsx scripts/migrate_json_to_postgres.ts\n');
    } else {
      console.log('Migration completed safely. Source JSON database was preserved intact.');
      console.log('To activate PostgreSQL in CHENLLA, configure:');
      console.log('  DATABASE_TYPE=postgres\n');
    }

    await adapter.close();
    process.exit(0);
  } catch (err: any) {
    console.error(`\n[FATAL ERROR] Migration failed: ${err.message}`);
    console.log('Safe abort: Source JSON database remains unchanged.');
    try {
      await adapter.close();
    } catch {}
    process.exit(1);
  }
}

runMigration();
