import { translations } from '../src/i18n';
import assert from 'node:assert';
import { initDB, dbService } from '../server/db';

console.log('--- CHENLLA Step 17: Brand Vocabulary & Localization Automated Test ---');

const locales = ['en', 'km', 'zh', 'fr'] as const;

// 1. Verify all brand vocabulary keys exist in all locales
const brandKeys = [
  'explorePulse',
  'pulseFeed',
  'createPulse',
  'bond',
  'bonded',
  'myBonds',
  'bondCount',
  'unbond',
  'circle',
  'myCircle',
  'circleMembers',
  'circleCommunity',
  'joinTribe',
  'inTribe',
  'myTribes',
  'tribeMembers',
  'leaveTribe',
  'becomeAlly',
  'myAllies',
  'allyCommunity',
  'allyBadge',
  'creatorAlly'
] as const;

const legacyUpdatedKeys = [
  'navShorts',
  'shortsTitle',
  'shortsEmpty',
  'shortsNext',
  'shortsPrev',
  'shortsFollow',
  'shortsFollowing',
  'followers',
  'subscribers',
  'noVideosYet',
  'trendingSubtitle',
  'followCreator',
  'followingCreator',
  'channelShorts',
  'subscribe',
  'subscribed',
  'unsubscribe',
  'subscribersListTab',
  'noChannelShorts',
  'subscriberGrowth',
  'noSubscribersYet',
  'mySubscriptions',
  'subscribedChannelsTitle',
  'noSubscriptionsYet'
] as const;

let totalChecks = 0;
let passedChecks = 0;

for (const loc of locales) {
  const dict = translations[loc];
  assert(dict, `Locale dictionary for "${loc}" must exist.`);
  console.log(`\nChecking locale: [${loc}]`);

  // Brand keys check
  for (const key of brandKeys) {
    totalChecks++;
    const val = (dict as any)[key];
    assert(typeof val === 'string' && val.trim().length > 0, `Missing or empty brand key "${key}" in locale "${loc}"`);
    passedChecks++;
  }
  console.log(`  ✓ All ${brandKeys.length} new brand keys present and non-empty in [${loc}]`);

  // Updated legacy keys check
  for (const key of legacyUpdatedKeys) {
    totalChecks++;
    const val = (dict as any)[key];
    assert(typeof val === 'string' && val.trim().length > 0, `Missing or empty legacy key "${key}" in locale "${loc}"`);
    passedChecks++;
  }
  console.log(`  ✓ All ${legacyUpdatedKeys.length} updated legacy keys present and non-empty in [${loc}]`);
}

// 2. Specific English Brand Terms verification
console.log('\nChecking English Brand Vocabulary Specific Terminology:');
const en = translations.en;

// PULSE
assert(en.navShorts.includes('PULSE'), 'en.navShorts must contain PULSE');
assert(en.shortsTitle.includes('PULSE'), 'en.shortsTitle must contain PULSE');
assert(en.channelShorts.includes('PULSE'), 'en.channelShorts must contain PULSE');
assert(en.explorePulse.includes('PULSE'), 'en.explorePulse must contain PULSE');
console.log('  ✓ PULSE terminology verified in English');

// BOND
assert(en.followers.includes('BOND'), 'en.followers must contain BOND');
assert(en.followCreator === 'BOND', `en.followCreator must be 'BOND', got '${en.followCreator}'`);
assert(en.followingCreator === 'Bonded', `en.followingCreator must be 'Bonded', got '${en.followingCreator}'`);
assert(en.shortsFollow === 'BOND', `en.shortsFollow must be 'BOND', got '${en.shortsFollow}'`);
assert(en.shortsFollowing === 'Bonded', `en.shortsFollowing must be 'Bonded', got '${en.shortsFollowing}'`);
console.log('  ✓ BOND terminology verified in English');

// CIRCLE
assert(en.circle.includes('CIRCLE'), 'en.circle must contain CIRCLE');
assert(en.myCircle.includes('CIRCLE'), 'en.myCircle must contain CIRCLE');
assert(en.circleCommunity.includes('CIRCLE'), 'en.circleCommunity must contain CIRCLE');
console.log('  ✓ CIRCLE terminology verified in English');

// TRIBE
assert(en.subscribe === 'Join TRIBE', `en.subscribe must be 'Join TRIBE', got '${en.subscribe}'`);
assert(en.subscribed === 'In TRIBE', `en.subscribed must be 'In TRIBE', got '${en.subscribed}'`);
assert(en.unsubscribe === 'Leave TRIBE', `en.unsubscribe must be 'Leave TRIBE', got '${en.unsubscribe}'`);
assert(en.subscribers.includes('TRIBE'), 'en.subscribers must contain TRIBE');
assert(en.mySubscriptions.includes('TRIBE'), 'en.mySubscriptions must contain TRIBE');
console.log('  ✓ TRIBE terminology verified in English');

// ALLY
assert(en.becomeAlly.includes('ALLY'), 'en.becomeAlly must contain ALLY');
assert(en.myAllies.includes('ALLIES'), 'en.myAllies must contain ALLIES');
assert(en.allyBadge.includes('ALLY'), 'en.allyBadge must contain ALLY');
console.log('  ✓ ALLY terminology verified in English');

// 3. Khmer Brand Vocabulary verification
console.log('\nChecking Khmer Brand Vocabulary:');
const km = translations.km;
assert(km.explorePulse.length > 0, 'km.explorePulse must not be empty');
assert(km.bond.length > 0, 'km.bond must not be empty');
assert(km.circle.length > 0, 'km.circle must not be empty');
assert(km.joinTribe.length > 0, 'km.joinTribe must not be empty');
assert(km.becomeAlly.length > 0, 'km.becomeAlly must not be empty');
console.log('  ✓ Khmer brand terms populated accurately');

// 4. Chinese Brand Vocabulary verification
console.log('\nChecking Chinese Brand Vocabulary:');
const zh = translations.zh;
assert(zh.explorePulse.includes('PULSE') || zh.explorePulse.includes('脉冲'), 'zh.explorePulse contains valid Chinese term');
assert(zh.bond.includes('BOND') || zh.bond.includes('联结') || zh.bond.includes('羁绊'), 'zh.bond contains valid Chinese term');
assert(zh.circle.includes('CIRCLE') || zh.circle.includes('圈子'), 'zh.circle contains valid Chinese term');
assert(zh.joinTribe.includes('TRIBE') || zh.joinTribe.includes('部落'), 'zh.joinTribe contains valid Chinese term');
assert(zh.becomeAlly.includes('ALLY') || zh.becomeAlly.includes('盟友'), 'zh.becomeAlly contains valid Chinese term');
console.log('  ✓ Chinese brand terms populated accurately');

// 5. French Brand Vocabulary verification
console.log('\nChecking French Brand Vocabulary:');
const fr = translations.fr;
assert(fr.explorePulse.includes('PULSE'), 'fr.explorePulse contains PULSE');
assert(fr.bond.includes('BOND') || fr.bond.includes('Lier'), 'fr.bond contains valid French term');
assert(fr.circle.includes('CIRCLE') || fr.circle.includes('Cercle'), 'fr.circle contains valid French term');
assert(fr.joinTribe.includes('TRIBE') || fr.joinTribe.includes('Rejoindre'), 'fr.joinTribe contains valid French term');
assert(fr.becomeAlly.includes('ALLY') || fr.becomeAlly.includes('Allié'), 'fr.becomeAlly contains valid French term');
console.log('  ✓ French brand terms populated accurately');

// 6. Backend API and Schema Safety Check
console.log('\nChecking Database & Model Integrity:');
initDB();
const user = dbService.getUserByHandle('chenlla');
assert(user, 'chenlla user exists in database');
assert(typeof user.subscribersCount === 'number', 'subscribersCount remains a numeric DB field');
assert(typeof user.followingCount === 'number', 'followingCount remains a numeric DB field');
console.log(`  ✓ DB user model intact: handle=@${user.handle}, subscribersCount=${user.subscribersCount}, followingCount=${user.followingCount}`);

const auditResult = dbService.auditDatabaseIntegrity();
assert(auditResult.integrityOk === true, 'DB integrity audit passed');
console.log(`  ✓ DB integrity status: integrityOk=${auditResult.integrityOk}, deduplicatedFollowers=${auditResult.deduplicatedFollowers}`);

console.log(`\n========================================`);
console.log(`ALL CHECKS PASSED: ${passedChecks}/${totalChecks} vocabulary checks passed.`);
console.log(`========================================\n`);
