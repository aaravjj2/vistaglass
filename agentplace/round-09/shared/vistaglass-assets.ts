// Pinned production art. Unverified spatial matches remain empty.
export const ASSET_ROLES = ['exterior','aisle','pavilion','hall','patio','lounge','village','honeymoon','evening'] as const;
export type AssetRole = typeof ASSET_ROLES[number];
export interface EstateAsset { url: string; alt: string }

const MANIFEST: Record<AssetRole, { url: string | null; alt: string }> = {
  exterior: { url: '/atelier-assets/shore.webp', alt: 'Glass gable reflected in water' },
  aisle: { url: '/atelier-assets/aisle.webp', alt: 'An aisle facing the water' },
  pavilion: { url: '/atelier-assets/glass-chapel.webp', alt: 'Glass ceremony interior study' },
  hall: { url: '/atelier-assets/lakeside-reception.webp', alt: 'Reception-setting concept study' },
  patio: { url: null, alt: 'Horizon Edge Patio above the water' },
  lounge: { url: null, alt: 'The Mezzanine Lounge' },
  village: { url: '/atelier-assets/lakeside-bungalow.webp', alt: 'Lakeside bungalow concept study' },
  honeymoon: { url: '/atelier-assets/woodland-treehouse.webp', alt: 'Woodland treehouse concept study' },
  evening: { url: '/atelier-assets/glass-chapel-evening.webp', alt: 'Evening glass architecture study' },
};

export function estateAsset(role: AssetRole): EstateAsset | null {
  const a = MANIFEST[role];
  return a.url ? { url: a.url, alt: a.alt } : null;
}
export const SPACE_ASSET: Record<string, AssetRole> = { pavilion: 'pavilion', hall: 'hall', patio: 'patio', lounge: 'lounge', village: 'village', honeymoon: 'honeymoon' };
export const ASSET_CAPTION = 'Conceptual estate visualization';
