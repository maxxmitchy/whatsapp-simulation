import type { MotionCharacterConfig, MotionCharacterStyle } from './motionTypes';

export interface MotionCharacterProfile {
  id: string;
  name: string;
  role: string;
  config: MotionCharacterConfig;
}

export const MOTION_CHARACTER_PROFILES: MotionCharacterProfile[] = [
  { id: 'studio-presenter', name: 'Presenter', role: 'Explains and guides', config: { characterId: 'studio-presenter', name: 'Presenter', style: 'presenter-avatar', pose: 'present', expression: 'confident', primaryColor: '#2563eb', secondaryColor: '#1e293b', skinColor: '#b77955', hairColor: '#172554', hairStyle: 'short', bodyType: 'average', wardrobe: 'professional', identitySeed: 101, accentColor: '#f59e0b', prop: 'none' } },
  { id: 'field-worker', name: 'Field worker', role: 'Carries and operates', config: { characterId: 'field-worker', name: 'Field worker', style: 'playful-cartoon', pose: 'carry', expression: 'focused', primaryColor: '#0f766e', secondaryColor: '#134e4a', skinColor: '#8d5a3b', hairColor: '#1f2937', hairStyle: 'short', bodyType: 'broad', wardrobe: 'workwear', identitySeed: 202, accentColor: '#facc15', prop: 'parcel' } },
  { id: 'clinical-professional', name: 'Clinical professional', role: 'Medical and science scenes', config: { characterId: 'clinical-professional', name: 'Clinical professional', style: 'minimal-editorial', pose: 'inspect', expression: 'focused', primaryColor: '#0e7490', secondaryColor: '#164e63', skinColor: '#a66b48', hairColor: '#334155', hairStyle: 'headwrap', bodyType: 'average', wardrobe: 'lab-coat', identitySeed: 303, accentColor: '#38bdf8', prop: 'clipboard' } },
  { id: 'documentary-subject', name: 'Documentary subject', role: 'Human-story scenes', config: { characterId: 'documentary-subject', name: 'Documentary subject', style: 'documentary-silhouette', pose: 'idle', expression: 'neutral', primaryColor: '#475569', secondaryColor: '#1e293b', skinColor: '#9a684c', hairColor: '#0f172a', hairStyle: 'curly', bodyType: 'average', wardrobe: 'casual', identitySeed: 404, accentColor: '#f97316', prop: 'none' } },
  { id: 'community-member', name: 'Community member', role: 'Community and education', config: { characterId: 'community-member', name: 'Community member', style: 'playful-cartoon', pose: 'collaborate', expression: 'happy', primaryColor: '#7c3aed', secondaryColor: '#4c1d95', skinColor: '#70452f', hairColor: '#1f2937', hairStyle: 'long', bodyType: 'slim', wardrobe: 'traditional', identitySeed: 505, accentColor: '#f0abfc', prop: 'phone' } },
];

export function resolveMotionCharacterProfile(profileId: string): MotionCharacterProfile | undefined {
  return MOTION_CHARACTER_PROFILES.find(profile => profile.id === profileId);
}

export function applyCharacterProfile(config: MotionCharacterConfig, profile: MotionCharacterProfile): MotionCharacterConfig {
  return { ...config, ...profile.config, pose: config.pose, expression: config.expression, characterId: profile.id, name: profile.name };
}

export function getCharacterProfileStyle(profile: MotionCharacterProfile): MotionCharacterStyle {
  return profile.config.style;
}
