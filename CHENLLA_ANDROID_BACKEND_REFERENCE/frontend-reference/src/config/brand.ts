export const BRAND_CONFIG = {
  name: 'CHENLLA',
  nameUpper: 'CHENLLA',
  nameLower: 'chenlla',
  nameTitle: 'Chenlla',
  tagline: 'Watch. Create. Share.',
  description: 'Watch. Create. Share. Discover videos, connect with amazing creators, and share your stories on CHENLLA.',
  fullTitle: 'CHENLLA — Watch. Create. Share.',
  company: 'CHENLLA Inc.',
  domain: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CHENLLA_DOMAIN) || 'chenlla.com',
  colors: {
    primary: '#168BE8', // Electric Sky Blue
    accent: '#FFC928',  // Warm Sunlight Yellow
    danger: '#F04444',  // Coral Red
    violet: '#7C3AED',  // Deep Violet
  },
  social: {
    twitter: '@chenlla',
    youtube: 'CHENLLA Official',
  }
};
