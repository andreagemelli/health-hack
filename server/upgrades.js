// Archero-style run upgrades, offered three at a time between waves. Pure play: nothing here touches health data.
export const UPGRADES = {
  multishot: { name: 'Multishot', desc: '+1 arrow per volley', icon: 'Crosshair', max: 4 },
  rapid: { name: 'Rapid Fire', desc: 'Shoot 20% faster', icon: 'Lightning', max: 5 },
  power: { name: 'Power Up', desc: '+25% damage', icon: 'Asterisk', max: 6 },
  vitality: { name: 'Vitality', desc: '+40 max HP and heal 40', icon: 'Heart', max: 6 },
  swift: { name: 'Swift Boots', desc: '+15% move speed', icon: 'Sneaker', max: 4 },
  crit: { name: 'Keen Eye', desc: '+12% critical hit chance', icon: 'Target', max: 4 },
  pierce: { name: 'Piercing', desc: 'Arrows pass through +1 enemy', icon: 'Knife', max: 3 },
  focus: { name: 'Focus', desc: 'Nova recharges 1s faster', icon: 'Sparkle', max: 3 },
};
