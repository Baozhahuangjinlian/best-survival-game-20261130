// Emberwild — the backpack: item names, icons and the crafting recipes the
// HUD and the build menu read. The counts themselves live on the player.

import { CRAFT } from './config.js';

export const ITEM_INFO = {
  wood: { name: 'Wood', icon: '🪵', color: '#a9743f' },
  stone: { name: 'Stone', icon: '🪨', color: '#9a9aa2' },
  berry: { name: 'Berries', icon: '🫐', color: '#d94f6b' },
  fiber: { name: 'Fiber', icon: '🌿', color: '#7fb069' },
  torch: { name: 'Torch', icon: '🔥', color: '#ff9d2e' },
};

/** Recipe lines for the build menu: [{ kind, label, hint, cost, afford }]. */
export function recipeList(inv) {
  return Object.entries(CRAFT).map(([kind, r]) => {
    const cost = Object.entries(r)
      .filter(([k]) => k !== 'label' && k !== 'hint')
      .map(([item, need]) => ({ item, need, have: inv[item] ?? 0 }));
    return { kind, label: r.label, hint: r.hint, cost, afford: cost.every((c) => c.have >= c.need) };
  });
}
