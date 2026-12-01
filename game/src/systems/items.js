// What exists on the island to carry: raw materials, food, tools and buildables, with the recipes
// that turn one into another. Every recipe spends something scarce to answer a danger.

/**
 * kind: material | food | tool | build
 * food: hunger restored (and health for cooked food); tool: damage and what it harvests faster.
 */
export const ITEMS = {
  wood: { name: 'Driftwood', kind: 'material', color: '#a8743f' },
  stone: { name: 'Stone', kind: 'material', color: '#9aa0a6' },
  fiber: { name: 'Sedge Fiber', kind: 'material', color: '#9fc45a' },
  flint: { name: 'Flint', kind: 'material', color: '#4b5563' },
  hide: { name: 'Boar Hide', kind: 'material', color: '#8a5a3c' },
  ember: { name: 'Gloam Ember', kind: 'material', color: '#7cf3ff' },
  berries: { name: 'Duskberries', kind: 'food', color: '#c0366b', hunger: 12, health: 0 },
  meat: { name: 'Raw Meat', kind: 'food', color: '#d9534f', hunger: 10, health: -6 },
  cooked: { name: 'Roast', kind: 'food', color: '#b5652d', hunger: 38, health: 10 },
  axe: { name: 'Flint Axe', kind: 'tool', color: '#c9a36b', damage: 9, chop: 3, mine: 1 },
  pick: { name: 'Stone Pick', kind: 'tool', color: '#aab0b8', damage: 8, chop: 1, mine: 3 },
  spear: { name: 'Bone Spear', kind: 'tool', color: '#e7dcc0', damage: 20, chop: 1, mine: 1, reach: 64 },
  torch: { name: 'Torch', kind: 'tool', color: '#ffb347', damage: 7, chop: 1, mine: 1, light: true },
  campfire: { name: 'Campfire', kind: 'build', color: '#ff7a2f' },
  wall: { name: 'Palisade', kind: 'build', color: '#8b5e34' },
  spikes: { name: 'Spike Trap', kind: 'build', color: '#b08850' },
  shelter: { name: 'Lean-to', kind: 'build', color: '#6f8f4e' },
  lantern: { name: 'Ember Lantern', kind: 'build', color: '#7cf3ff' },
};

/** Recipes in the order the craft panel lists them. `near` names a structure that must be close. */
export const RECIPES = [
  { out: 'axe', count: 1, cost: { wood: 3, flint: 1, fiber: 2 }, hint: 'Chops trees three times faster' },
  { out: 'pick', count: 1, cost: { wood: 3, stone: 3, fiber: 2 }, hint: 'Breaks rock and frees flint' },
  { out: 'torch', count: 1, cost: { wood: 2, fiber: 2 }, hint: 'Carried light. Gloamstalkers shy away' },
  { out: 'campfire', count: 1, cost: { wood: 6, stone: 4 }, hint: 'Warmth, light and cooking. Feed it wood' },
  { out: 'spear', count: 1, cost: { wood: 4, flint: 3, hide: 1 }, hint: 'Long reach, heavy hits' },
  { out: 'wall', count: 2, cost: { wood: 4 }, hint: 'Blocks beasts until they break it' },
  { out: 'spikes', count: 1, cost: { wood: 3, flint: 2 }, hint: 'Wounds whatever steps on it' },
  { out: 'shelter', count: 1, cost: { wood: 8, fiber: 6, hide: 1 }, hint: 'Keeps rain off. Rest heals faster' },
  { out: 'lantern', count: 1, cost: { stone: 3, ember: 2 }, hint: 'Undying blue light from gloam embers' },
];

/** Whether `inventory` holds everything `recipe` costs. */
export function canAfford(inventory, recipe) {
  return Object.entries(recipe.cost).every(([id, n]) => inventory.count(id) >= n);
}
