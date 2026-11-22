import re

with open('src/i18n/index.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update Translations interface
new_interface_fields = """  // Brand Terminology (STEP 17)
  explorePulse: string;
  pulseFeed: string;
  createPulse: string;
  bond: string;
  bonded: string;
  myBonds: string;
  bondCount: string;
  unbond: string;
  circle: string;
  myCircle: string;
  circleMembers: string;
  circleCommunity: string;
  joinTribe: string;
  inTribe: string;
  myTribes: string;
  tribeMembers: string;
  leaveTribe: string;
  becomeAlly: string;
  myAllies: string;
  allyCommunity: string;
  allyBadge: string;
  creatorAlly: string;
}"""

content = content.replace("  databaseHealth: string;\n}", "  databaseHealth: string;\n" + new_interface_fields)

# 2. Update English translations
en_additions = """    databaseHealth: 'Database Health',

    // Brand Terminology (STEP 17)
    explorePulse: 'Explore PULSE',
    pulseFeed: 'PULSE Feed',
    createPulse: 'Create PULSE',
    bond: 'BOND',
    bonded: 'Bonded',
    myBonds: 'My BONDS',
    bondCount: 'BOND Count',
    unbond: 'Unbond',
    circle: 'CIRCLE',
    myCircle: 'My CIRCLE',
    circleMembers: 'CIRCLE Members',
    circleCommunity: 'CIRCLE Community',
    joinTribe: 'Join TRIBE',
    inTribe: 'In TRIBE',
    myTribes: 'My TRIBES',
    tribeMembers: 'TRIBE Members',
    leaveTribe: 'Leave TRIBE',
    becomeAlly: 'Become an ALLY',
    myAllies: 'My ALLIES',
    allyCommunity: 'ALLY Community',
    allyBadge: 'ALLY',
    creatorAlly: 'Creator ALLY'
  },"""

# Replace in en block
# Let's find en section up to 'km: {'
en_part = content[content.find("en: {"):content.find("km: {")]
en_part_mod = en_part
en_part_mod = en_part_mod.replace("navShorts: 'Shorts'", "navShorts: 'PULSE'")
en_part_mod = en_part_mod.replace("shortsTitle: 'Shorts'", "shortsTitle: 'PULSE'")
en_part_mod = en_part_mod.replace("shortsEmpty: 'No Shorts available yet.'", "shortsEmpty: 'No PULSE videos available yet.'")
en_part_mod = en_part_mod.replace("shortsNext: 'Next Short'", "shortsNext: 'Next PULSE'")
en_part_mod = en_part_mod.replace("shortsPrev: 'Previous Short'", "shortsPrev: 'Previous PULSE'")
en_part_mod = en_part_mod.replace("shortsFollow: 'Follow'", "shortsFollow: 'BOND'")
en_part_mod = en_part_mod.replace("shortsFollowing: 'Following'", "shortsFollowing: 'Bonded'")
en_part_mod = en_part_mod.replace("followers: 'Followers'", "followers: 'BONDS'")
en_part_mod = en_part_mod.replace("subscribers: 'Subscribers'", "subscribers: 'TRIBE Members'")
en_part_mod = en_part_mod.replace("noVideosYet: 'No videos uploaded yet. Share your first video with the CHENLLA community!'", "noVideosYet: 'No videos uploaded yet. Share your first video with the CHENLLA CIRCLE!'")
en_part_mod = en_part_mod.replace("trendingSubtitle: 'The most engaging videos across the CHENLLA community'", "trendingSubtitle: 'The most engaging videos across the CHENLLA CIRCLE'")
en_part_mod = en_part_mod.replace("followCreator: 'Follow'", "followCreator: 'BOND'")
en_part_mod = en_part_mod.replace("followingCreator: 'Following'", "followingCreator: 'Bonded'")
en_part_mod = en_part_mod.replace("channelShorts: 'Shorts'", "channelShorts: 'PULSE'")
en_part_mod = en_part_mod.replace("subscribe: 'Subscribe'", "subscribe: 'Join TRIBE'")
en_part_mod = en_part_mod.replace("subscribed: 'Subscribed'", "subscribed: 'In TRIBE'")
en_part_mod = en_part_mod.replace("unsubscribe: 'Unsubscribe'", "unsubscribe: 'Leave TRIBE'")
en_part_mod = en_part_mod.replace("subscribersListTab: 'Subscribers'", "subscribersListTab: 'TRIBE Members'")
en_part_mod = en_part_mod.replace("noChannelShorts: 'No shorts uploaded by this creator yet.'", "noChannelShorts: 'No PULSE uploaded by this creator yet.'")
en_part_mod = en_part_mod.replace("subscriberGrowth: 'Subscriber Growth'", "subscriberGrowth: 'TRIBE Growth'")
en_part_mod = en_part_mod.replace("noSubscribersYet: 'No subscribers yet. Share your channel to grow your community!'", "noSubscribersYet: 'No TRIBE members yet. Share your channel to grow your CIRCLE!'")
en_part_mod = en_part_mod.replace("mySubscriptions: 'Subscriptions'", "mySubscriptions: 'My TRIBES'")
en_part_mod = en_part_mod.replace("noSubscriptionsYet: 'No subscriptions yet. Subscribe to channels you love to see them here.'", "noSubscriptionsYet: 'You have not joined any TRIBES yet. Join TRIBES you love to see them here.'")
en_part_mod = en_part_mod.replace("subscribedChannelsTitle: 'Subscribed Channels'", "subscribedChannelsTitle: 'My TRIBES'")
en_part_mod = en_part_mod.replace("databaseHealth: 'Database Health'\n  },", en_additions)

content = content[:content.find("en: {")] + en_part_mod + content[content.find("km: {"):]

# 3. Update Khmer (km) translations
km_additions = """    databaseHealth: 'សុខភាពមូលដ្ឋានទិន្នន័យ',

    // Brand Terminology (STEP 17)
    explorePulse: 'រុករក PULSE',
    pulseFeed: 'មតិព័ត៌មាន PULSE',
    createPulse: 'បង្កើត PULSE',
    bond: 'BOND',
    bonded: 'បានភ្ជាប់ BOND',
    myBonds: 'BONDS របស់ខ្ញុំ',
    bondCount: 'ចំនួន BOND',
    unbond: 'ផ្ដាច់ BOND',
    circle: 'CIRCLE',
    myCircle: 'CIRCLE របស់ខ្ញុំ',
    circleMembers: 'សមាជិក CIRCLE',
    circleCommunity: 'សហគមន៍ CIRCLE',
    joinTribe: 'ចូលរួម TRIBE',
    inTribe: 'នៅក្នុង TRIBE',
    myTribes: 'TRIBES របស់ខ្ញុំ',
    tribeMembers: 'សមាជិក TRIBE',
    leaveTribe: 'ចាកចេញពី TRIBE',
    becomeAlly: 'ក្លាយជា ALLY',
    myAllies: 'ALLIES របស់ខ្ញុំ',
    allyCommunity: 'សហគមន៍ ALLY',
    allyBadge: 'ALLY',
    creatorAlly: 'អ្នកគាំទ្រ ALLY'
  },"""

km_part = content[content.find("km: {"):content.find("zh: {")]
km_part_mod = km_part
km_part_mod = km_part_mod.replace("navShorts: 'វីដេអូខ្លី'", "navShorts: 'PULSE'")
km_part_mod = km_part_mod.replace("shortsTitle: 'វីដេអូខ្លីៗ'", "shortsTitle: 'PULSE'")
km_part_mod = km_part_mod.replace("shortsEmpty: 'មិនទាន់មានវីដេអូខ្លីនៅឡើយទេ។'", "shortsEmpty: 'មិនទាន់មានវីដេអូ PULSE នៅឡើយទេ។'")
km_part_mod = km_part_mod.replace("shortsNext: 'វីដេអូបន្ទាប់'", "shortsNext: 'PULSE បន្ទាប់'")
km_part_mod = km_part_mod.replace("shortsPrev: 'វីដេអូមុន'", "shortsPrev: 'PULSE មុន'")
km_part_mod = km_part_mod.replace("shortsFollow: 'តាមដាន'", "shortsFollow: 'BOND'")
km_part_mod = km_part_mod.replace("shortsFollowing: 'កំពុងតាមដាន'", "shortsFollowing: 'បាន BOND'")
km_part_mod = km_part_mod.replace("followers: 'អ្នកតាមដាន'", "followers: 'BONDS'")
km_part_mod = km_part_mod.replace("subscribers: 'អ្នកជាវ'", "subscribers: 'សមាជិក TRIBE'")
km_part_mod = km_part_mod.replace("noVideosYet: 'មិនទាន់មានវីដេអូនៅឡើយទេ។ ចែករំលែកវីដេអូដំបូងរបស់អ្នកជាមួយសហគមន៍ CHENLLA!'", "noVideosYet: 'មិនទាន់មានវីដេអូនៅឡើយទេ។ ចែករំលែកវីដេអូដំបូងរបស់អ្នកជាមួយ CHENLLA CIRCLE!'")
km_part_mod = km_part_mod.replace("trendingSubtitle: 'វីដេអូដែលមានការចូលរួមច្រើនជាងគេក្នុងសហគមន៍ CHENLLA'", "trendingSubtitle: 'វីដេអូដែលមានការចូលរួមច្រើនជាងគេក្នុង CHENLLA CIRCLE'")
km_part_mod = km_part_mod.replace("followCreator: 'តាមដាន'", "followCreator: 'ភ្ជាប់ BOND'")
km_part_mod = km_part_mod.replace("followingCreator: 'កំពុងតាមដាន'", "followingCreator: 'បានភ្ជាប់ BOND'")
km_part_mod = km_part_mod.replace("channelShorts: 'វីដេអូខ្លី'", "channelShorts: 'PULSE'")
km_part_mod = km_part_mod.replace("subscribe: 'ជាវឆានែល'", "subscribe: 'ចូលរួម TRIBE'")
km_part_mod = km_part_mod.replace("subscribed: 'បានជាវរួចហើយ'", "subscribed: 'នៅក្នុង TRIBE'")
km_part_mod = km_part_mod.replace("unsubscribe: 'ឈប់ជាវ'", "unsubscribe: 'ចាកចេញពី TRIBE'")
km_part_mod = km_part_mod.replace("subscribersListTab: 'អ្នកជាវ'", "subscribersListTab: 'សមាជិក TRIBE'")
km_part_mod = km_part_mod.replace("noChannelShorts: 'មិនទាន់មានវីដេអូខ្លីនៅឡើយទេ។'", "noChannelShorts: 'មិនទាន់មាន PULSE នៅឡើយទេ។'")
km_part_mod = km_part_mod.replace("subscriberGrowth: 'កំណើនអ្នកជាវ'", "subscriberGrowth: 'កំណើន TRIBE'")
km_part_mod = km_part_mod.replace("noSubscribersYet: 'មិនទាន់មានអ្នកជាវនៅឡើយទេ។ ចែករំលែកឆានែលរបស់អ្នកដើម្បីបង្កើនសហគមន៍!'", "noSubscribersYet: 'មិនទាន់មានសមាជិក TRIBE នៅឡើយទេ។ ចែករំលែកឆានែលរបស់អ្នកដើម្បីបង្កើន CIRCLE!'")
km_part_mod = km_part_mod.replace("mySubscriptions: 'ឆានែលដែលបានជាវ'", "mySubscriptions: 'TRIBES របស់ខ្ញុំ'")
km_part_mod = km_part_mod.replace("noSubscriptionsYet: 'អ្នកមិនទាន់បានជាវឆានែលណាមួយនៅឡើយទេ។'", "noSubscriptionsYet: 'អ្នកមិនទាន់បានចូលរួម TRIBE ណាមួយនៅឡើយទេ។'")
km_part_mod = km_part_mod.replace("subscribedChannelsTitle: 'ប៉ុស្តិ៍ដែលបានជាវ'", "subscribedChannelsTitle: 'TRIBES របស់ខ្ញុំ'")
km_part_mod = km_part_mod.replace("databaseHealth: 'សុខភាពមូលដ្ឋានទិន្នន័យ'\n  },", km_additions)

content = content[:content.find("km: {")] + km_part_mod + content[content.find("zh: {"):]

# 4. Update Chinese (zh) translations
zh_additions = """    databaseHealth: '数据库完整性',

    // Brand Terminology (STEP 17)
    explorePulse: '探索 PULSE',
    pulseFeed: 'PULSE 动态流',
    createPulse: '创作 PULSE',
    bond: 'BOND 关联',
    bonded: '已结成 BOND',
    myBonds: '我的 BONDS',
    bondCount: 'BOND 关联数',
    unbond: '解除 BOND',
    circle: 'CIRCLE 圈子',
    myCircle: '我的 CIRCLE',
    circleMembers: 'CIRCLE 圈友',
    circleCommunity: 'CIRCLE 社区',
    joinTribe: '加入 TRIBE',
    inTribe: '已在 TRIBE',
    myTribes: '我的 TRIBES',
    tribeMembers: 'TRIBE 成员',
    leaveTribe: '退出 TRIBE',
    becomeAlly: '成为 ALLY',
    myAllies: '我的 ALLIES',
    allyCommunity: 'ALLY 专属圈',
    allyBadge: 'ALLY',
    creatorAlly: '创作者 ALLY'
  },"""

zh_part = content[content.find("zh: {"):content.find("fr: {")]
zh_part_mod = zh_part
zh_part_mod = zh_part_mod.replace("navShorts: '短视频'", "navShorts: 'PULSE'")
zh_part_mod = zh_part_mod.replace("shortsTitle: '短视频'", "shortsTitle: 'PULSE 视界'")
zh_part_mod = zh_part_mod.replace("shortsEmpty: '暂无短视频。'", "shortsEmpty: '暂无 PULSE 视频。'")
zh_part_mod = zh_part_mod.replace("shortsNext: '下一个'", "shortsNext: '下一个 PULSE'")
zh_part_mod = zh_part_mod.replace("shortsPrev: '上一个'", "shortsPrev: '上一个 PULSE'")
zh_part_mod = zh_part_mod.replace("shortsFollow: '关注'", "shortsFollow: 'BOND'")
zh_part_mod = zh_part_mod.replace("shortsFollowing: '已关注'", "shortsFollowing: '已 BOND'")
zh_part_mod = zh_part_mod.replace("followers: '关注者'", "followers: 'BONDS'")
zh_part_mod = zh_part_mod.replace("subscribers: '订阅人数'", "subscribers: 'TRIBE 成员'")
zh_part_mod = zh_part_mod.replace("noVideosYet: '暂无上传视频。立即向 CHENLLA 社区分享您的第一个作品！'", "noVideosYet: '暂无上传视频。立即向 CHENLLA CIRCLE 分享您的第一个作品！'")
zh_part_mod = zh_part_mod.replace("trendingSubtitle: 'CHENLLA 社区互动量最高的热门内容'", "trendingSubtitle: 'CHENLLA CIRCLE 互动量最高的热门内容'")
zh_part_mod = zh_part_mod.replace("followCreator: '关注'", "followCreator: 'BOND 关联'")
zh_part_mod = zh_part_mod.replace("followingCreator: '已关注'", "followingCreator: '已 BOND'")
zh_part_mod = zh_part_mod.replace("channelShorts: 'Shorts短片'", "channelShorts: 'PULSE'")
zh_part_mod = zh_part_mod.replace("subscribe: '订阅频道'", "subscribe: '加入 TRIBE'")
zh_part_mod = zh_part_mod.replace("subscribed: '已订阅'", "subscribed: '已在 TRIBE'")
zh_part_mod = zh_part_mod.replace("unsubscribe: '取消订阅'", "unsubscribe: '退出 TRIBE'")
zh_part_mod = zh_part_mod.replace("subscribersListTab: '订阅者列表'", "subscribersListTab: 'TRIBE 成员列表'")
zh_part_mod = zh_part_mod.replace("noChannelShorts: '暂未发布任何短视频。'", "noChannelShorts: '暂未发布任何 PULSE 视频。'")
zh_part_mod = zh_part_mod.replace("subscriberGrowth: '订阅者增长趋势'", "subscriberGrowth: 'TRIBE 增长趋势'")
zh_part_mod = zh_part_mod.replace("noSubscribersYet: '暂无订阅者。分享您的频道以建立您的社区！'", "noSubscribersYet: '暂无 TRIBE 成员。分享您的频道以壮大您的 CIRCLE！'")
zh_part_mod = zh_part_mod.replace("mySubscriptions: '我的订阅'", "mySubscriptions: '我的 TRIBES'")
zh_part_mod = zh_part_mod.replace("noSubscriptionsYet: '您尚未订阅任何创作者频道。'", "noSubscriptionsYet: '您尚未加入任何 TRIBE 部落。'")
zh_part_mod = zh_part_mod.replace("subscribedChannelsTitle: '已订阅频道'", "subscribedChannelsTitle: '已加入的 TRIBES'")
zh_part_mod = zh_part_mod.replace("databaseHealth: '数据库完整性'\n  },", zh_additions)

content = content[:content.find("zh: {")] + zh_part_mod + content[content.find("fr: {"):]

# 5. Update French (fr) translations
fr_additions = """    databaseHealth: 'Intégrité de la base de données',

    // Brand Terminology (STEP 17)
    explorePulse: 'Explorer PULSE',
    pulseFeed: 'Flux PULSE',
    createPulse: 'Créer un PULSE',
    bond: 'BOND',
    bonded: 'Bonded',
    myBonds: 'Mes BONDS',
    bondCount: 'Nombre de BONDS',
    unbond: 'Rompre le BOND',
    circle: 'CIRCLE',
    myCircle: 'Mon CIRCLE',
    circleMembers: 'Membres du CIRCLE',
    circleCommunity: 'Communauté CIRCLE',
    joinTribe: 'Rejoindre la TRIBE',
    inTribe: 'Dans la TRIBE',
    myTribes: 'Mes TRIBES',
    tribeMembers: 'Membres de la TRIBE',
    leaveTribe: 'Quitter la TRIBE',
    becomeAlly: 'Devenir un ALLY',
    myAllies: 'Mes ALLIES',
    allyCommunity: 'Communauté ALLY',
    allyBadge: 'ALLY',
    creatorAlly: 'ALLY Créateur'
  }
};"""

fr_part = content[content.find("fr: {"):]
fr_part_mod = fr_part
fr_part_mod = fr_part_mod.replace("navShorts: 'Shorts'", "navShorts: 'PULSE'")
fr_part_mod = fr_part_mod.replace("shortsTitle: 'Shorts'", "shortsTitle: 'PULSE'")
fr_part_mod = fr_part_mod.replace("shortsEmpty: 'Aucun Short disponible pour le moment.'", "shortsEmpty: 'Aucun PULSE disponible pour le moment.'")
fr_part_mod = fr_part_mod.replace("shortsNext: 'Short suivant'", "shortsNext: 'PULSE suivant'")
fr_part_mod = fr_part_mod.replace("shortsPrev: 'Short précédent'", "shortsPrev: 'PULSE précédent'")
fr_part_mod = fr_part_mod.replace("shortsFollow: 'Suivre'", "shortsFollow: 'BOND'")
fr_part_mod = fr_part_mod.replace("shortsFollowing: 'Abonné'", "shortsFollowing: 'Bonded'")
fr_part_mod = fr_part_mod.replace("followers: 'Abonnés'", "followers: 'BONDS'")
fr_part_mod = fr_part_mod.replace("subscribers: 'Abonnés'", "subscribers: 'Membres de la TRIBE'")
fr_part_mod = fr_part_mod.replace("noVideosYet: 'Aucune vidéo mise en ligne. Partagez votre premier film avec la communauté CHENLLA !'", "noVideosYet: 'Aucune vidéo mise en ligne. Partagez votre premier film avec le CIRCLE CHENLLA !'")
fr_part_mod = fr_part_mod.replace("trendingSubtitle: 'Les vidéos les plus populaires de la communauté CHENLLA'", "trendingSubtitle: 'Les vidéos les plus populaires au sein du CIRCLE CHENLLA'")
fr_part_mod = fr_part_mod.replace("followCreator: 'S\\'abonner'", "followCreator: 'BOND'")
fr_part_mod = fr_part_mod.replace("followingCreator: 'Abonné'", "followingCreator: 'Bonded'")
fr_part_mod = fr_part_mod.replace("channelShorts: 'Shorts'", "channelShorts: 'PULSE'")
fr_part_mod = fr_part_mod.replace("subscribe: 'S\\'abonner'", "subscribe: 'Rejoindre la TRIBE'")
fr_part_mod = fr_part_mod.replace("subscribed: 'Abonné'", "subscribed: 'Dans la TRIBE'")
fr_part_mod = fr_part_mod.replace("unsubscribe: 'Se désabonner'", "unsubscribe: 'Quitter la TRIBE'")
fr_part_mod = fr_part_mod.replace("subscribersListTab: 'Abonnés'", "subscribersListTab: 'Membres de la TRIBE'")
fr_part_mod = fr_part_mod.replace("noChannelShorts: 'Aucun format court publié pour le moment.'", "noChannelShorts: 'Aucun PULSE publié par ce créateur pour le moment.'")
fr_part_mod = fr_part_mod.replace("subscriberGrowth: 'Évolution des abonnés'", "subscriberGrowth: 'Croissance de la TRIBE'")
fr_part_mod = fr_part_mod.replace("noSubscribersYet: 'Aucun abonné pour le moment. Partagez votre chaîne pour développer votre communauté !'", "noSubscribersYet: 'Aucun membre de TRIBE pour le moment. Partagez votre chaîne pour développer votre CIRCLE !'")
fr_part_mod = fr_part_mod.replace("mySubscriptions: 'Mes abonnements'", "mySubscriptions: 'Mes TRIBES'")
fr_part_mod = fr_part_mod.replace("noSubscriptionsYet: 'Vous n\\'êtes abonné à aucune chaîne pour le moment.'", "noSubscriptionsYet: 'Vous n\\'avez rejoint aucune TRIBE pour le moment.'")
fr_part_mod = fr_part_mod.replace("subscribedChannelsTitle: 'Chaînes suivies'", "subscribedChannelsTitle: 'Mes TRIBES'")
fr_part_mod = fr_part_mod.replace("databaseHealth: 'Intégrité de la base de données'\n  }\n};", fr_additions)

content = content[:content.find("fr: {")] + fr_part_mod

with open('src/i18n/index.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("i18n updated successfully!")
