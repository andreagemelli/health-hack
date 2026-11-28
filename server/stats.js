// Single source of truth mapping every Companion-updatable stat (6 Attributes + Mana + Cooking)
// to real, tangible gameplay effects in both Open-World Town and Co-op Dungeons.

const BASE_FIRE_DELAY = 0.42;

export function deriveHeroStats(input = {}) {
  const attrs = input.attributes || input;
  const con = Math.max(0, Number(attrs.constitution) || 0);
  const str = Math.max(0, Number(attrs.strength) || 0);
  const dex = Math.max(0, Number(attrs.dexterity) || 0);
  const wis = Math.max(0, Number(attrs.wisdom) || 0);
  const int = Math.max(0, Number(attrs.intelligence) || 0);
  const cha = Math.max(0, Number(attrs.charisma) || 0);
  const mana = Math.max(0, Number(input.mana) || 0);
  const cooking = Math.max(0, Number(input.cooking ?? input.professions?.cooking) || 0);

  // --- Co-op Dungeon Combat Stats ---
  const maxHp = 100 + con * 15;
  const damage = 18 + str * 3 + dex * 2;
  const speed = 6.5 + Math.min(3, dex * 0.25);
  const crit = Math.min(0.45, 0.05 + int * 0.04);
  const fireDelay = Math.max(0.28, Number((BASE_FIRE_DELAY * (1 - Math.min(0.25, int * 0.025))).toFixed(3)));
  const pierce = int >= 5 ? 1 : 0;
  const abilityCd = Math.max(2.5, Number((5 - wis * 0.25).toFixed(2)));
  const novaShield = 25 + Math.min(35, wis * 4);
  const novaHeal = 15 + cha * 4;
  const reviveRate = Number((1 + Math.min(1.5, cha * 0.15)).toFixed(2));
  const dashCdMs = Math.max(1000, 2000 - dex * 90);
  const startShield = Math.min(45, Math.round(mana * 3));
  const novaShots = 8 + Math.min(4, Math.floor(mana / 4)) + Math.min(4, Math.floor(int / 2)); // a calm mind adds bolts
  const healOrb = 25 + Math.min(30, cooking * 5);
  const waveHealBonus = Math.min(35, cooking * 5 + con * 2);

  // --- Open-World Town Movement & Parkour Stats ---
  const speedBoostPct = Math.min(0.45, dex * 0.04);
  const manaSprintPct = Math.min(0.15, mana * 0.015);
  const townWalkSpeed = Number((5.2 * (1 + speedBoostPct)).toFixed(2));
  const townSprintSpeed = Number((8.2 * (1 + speedBoostPct + manaSprintPct)).toFixed(2));
  const townDashCd = Math.max(0.75, Number((1.5 - dex * 0.075).toFixed(2)));
  const jumpBoostPct = Math.min(0.35, str * 0.03 + con * 0.015);
  const jumpPower = Number((7.2 * (1 + jumpBoostPct)).toFixed(2));
  const doubleJumpPower = Number((9.2 * (1 + jumpBoostPct)).toFixed(2));

  return {
    // Raw normalized values
    con, str, dex, wis, int, cha, mana, cooking,
    // Dungeon
    maxHp, damage, speed, crit, fireDelay, pierce, abilityCd,
    novaShield, novaHeal, reviveRate, dashCdMs, startShield, novaShots, healOrb, waveHealBonus,
    // Town
    townWalkSpeed, townSprintSpeed, townDashCd, jumpPower, doubleJumpPower,
    speedBoostPct: Math.round(speedBoostPct * 100),
    jumpBoostPct: Math.round(jumpBoostPct * 100),
  };
}
