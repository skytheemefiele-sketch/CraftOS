export type CharacterIdentityProfile = {
  id: string;
  name: string;
  visualDescription: string;
  palette: string;
  proportions: string;
  outfit: string;
  distinguishingFeatures: string;
  referenceAssetIds: string[];
  updatedAt: number;
};

const STORAGE_KEY = 'craftos.character-identity-profiles.v1';
const MAX_PROFILES = 50;
const MAX_TEXT = 1200;

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_TEXT) : '';
}

export function validateCharacterIdentityProfile(value: unknown): CharacterIdentityProfile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid_character_profile');
  const profile = value as Record<string, unknown>;
  if (typeof profile.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(profile.id)) throw new Error('invalid_character_profile_id');
  const name = cleanText(profile.name);
  if (!name || name.length > 80) throw new Error('character_profile_name_required');
  if (!Array.isArray(profile.referenceAssetIds) || profile.referenceAssetIds.length > 12 ||
      profile.referenceAssetIds.some(id => typeof id !== 'string' || id.length > 128) ||
      new Set(profile.referenceAssetIds).size !== profile.referenceAssetIds.length) throw new Error('invalid_character_profile_references');
  const updatedAt = Number(profile.updatedAt);
  if (!Number.isFinite(updatedAt) || updatedAt < 0) throw new Error('invalid_character_profile_timestamp');
  return {
    id: profile.id,
    name,
    visualDescription: cleanText(profile.visualDescription),
    palette: cleanText(profile.palette),
    proportions: cleanText(profile.proportions),
    outfit: cleanText(profile.outfit),
    distinguishingFeatures: cleanText(profile.distinguishingFeatures),
    referenceAssetIds: [...profile.referenceAssetIds] as string[],
    updatedAt
  };
}

export function parseCharacterIdentityProfiles(raw: string | null): CharacterIdentityProfile[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_PROFILES).map(validateCharacterIdentityProfile);
  } catch {
    return [];
  }
}

export function serializeCharacterIdentityProfiles(profiles: CharacterIdentityProfile[]): string {
  if (!Array.isArray(profiles) || profiles.length > MAX_PROFILES) throw new Error('character_profile_limit_exceeded');
  const validated = profiles.map(validateCharacterIdentityProfile);
  if (new Set(validated.map(profile => profile.id)).size !== validated.length) throw new Error('duplicate_character_profile_id');
  return JSON.stringify(validated);
}

export function characterProfilePrompt(profileValue: CharacterIdentityProfile): string {
  const profile = validateCharacterIdentityProfile(profileValue);
  const fields = [
    ['Visual identity', profile.visualDescription],
    ['Colour palette', profile.palette],
    ['Body proportions', profile.proportions],
    ['Clothing', profile.outfit],
    ['Distinctive details', profile.distinguishingFeatures]
  ].filter(([, value]) => value);
  if (!fields.length) return '';
  return [
    'CHARACTER CONTINUITY PROFILE — ' + profile.name,
    'Keep this character recognisably consistent across all requested images and animation frames. Treat the following as fixed identity constraints unless the brief explicitly requests a change:',
    ...fields.map(([label, value]) => label + ': ' + value),
    'Do not redesign the face, silhouette, palette, clothing or distinctive details between frames. Preserve the same character identity and proportions.'
  ].join('\n');
}
