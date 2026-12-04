/**
 * Central asset registry. Every file the game loads is declared here.
 * Character spritesheets are derived from the generated manifests.
 */
import { CHARACTER_ORDER } from './characters';
import { SPRITE_MANIFESTS, textureKey } from './animations';

export type AssetEntry =
  | { type: 'spritesheet'; key: string; url: string; frameWidth: number; frameHeight: number }
  | { type: 'image'; key: string; url: string }
  | { type: 'audio'; key: string; url: string[] };

export function buildAssetList(): AssetEntry[] {
  const list: AssetEntry[] = [];
  for (const id of CHARACTER_ORDER) {
    const m = SPRITE_MANIFESTS[id];
    for (const [anim, a] of Object.entries(m.animations)) {
      list.push({
        type: 'spritesheet',
        key: textureKey(id, anim),
        url: a.file,
        frameWidth: m.frameWidth,
        frameHeight: m.frameHeight,
      });
    }
  }
  list.push({ type: 'image', key: 'title_bg', url: 'assets/backgrounds/title_bg.webp' });
  list.push({ type: 'image', key: 'title_logo', url: 'assets/ui/title_logo.webp' });
  // Future files: collectibles/, objects/, backgrounds/, effects/, ui/ (assets/...)
  // e.g. list.push({ type: 'image', key: 'biscuit', url: 'assets/collectibles/biscuit.webp' });
  return list;
}
