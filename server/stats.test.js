process.env.AUTH_SECRET = process.env.AUTH_SECRET || 'test-secret';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveHeroStats } from './stats.js';
import { profiles } from './profile.js';
const { DungeonRoom } = await import('./dungeonRoom.js');

test('every Companion-updatable stat produces real derived gameplay bonuses', () => {
  const base = deriveHeroStats();
  const trained = deriveHeroStats({
    attributes: {
      constitution: 4,
      strength: 5,
      dexterity: 6,
      wisdom: 4,
      intelligence: 5,
      charisma: 4,
    },
    mana: 8,
    cooking: 3,
  });

  // Constitution -> Max HP & wave heal
  assert.ok(trained.maxHp > base.maxHp);
  assert.ok(trained.waveHealBonus > base.waveHealBonus);
  // Strength -> Attack & higher Town jump/double-jump
  assert.ok(trained.damage > base.damage);
  assert.ok(trained.jumpPower > base.jumpPower);
  assert.ok(trained.doubleJumpPower > base.doubleJumpPower);
  // Dexterity -> Speed & faster Town/Dungeon dash cooldown
  assert.ok(trained.speed > base.speed);
  assert.ok(trained.townWalkSpeed > base.townWalkSpeed);
  assert.ok(trained.townDashCd < base.townDashCd);
  assert.ok(trained.dashCdMs < base.dashCdMs);
  // Wisdom -> Faster Nova cooldown & stronger Nova shield
  assert.ok(trained.abilityCd < base.abilityCd);
  assert.ok(trained.novaShield > base.novaShield);
  // Intelligence -> Higher Crit, faster Fire Rate & Pierce at INT >= 5
  assert.ok(trained.crit > base.crit);
  assert.ok(trained.fireDelay < base.fireDelay);
  assert.equal(trained.pierce, 1);
  // Charisma -> Faster Ally Revive & stronger Party Nova heal
  assert.ok(trained.reviveRate > base.reviveRate);
  assert.ok(trained.novaHeal > base.novaHeal);
  // Mana (water) -> Starting shield, extra Nova projectiles & sprint speed
  assert.ok(trained.startShield > base.startShield);
  assert.ok(trained.novaShots > base.novaShots);
  assert.ok(trained.townSprintSpeed > trained.townWalkSpeed);
  // Cooking -> Stronger heal orbs & wave-clear heal bonus
  assert.ok(trained.healOrb > base.healOrb);
});

test('DungeonRoom applies Wisdom, Intelligence, Charisma, Mana, and Cooking live in combat', () => {
  const code = 'STTST';
  profiles.set(code, {
    hero: {
      level: 5,
      mana: 8,
      professions: { cooking: 3 },
      attributes: {
        constitution: 2,
        strength: 3,
        dexterity: 4,
        wisdom: 4,
        intelligence: 5,
        charisma: 4,
      },
    },
  });

  const room = new DungeonRoom();
  room.setSimulationInterval = () => {};
  room.onCreate({ biome: 'crypt' });
  room.onJoin({ sessionId: 'h1', auth: { username: 'Aria' } }, { code });
  const h = room.state.heroes.get('h1');

  assert.equal(h.maxHp, 130); // CON
  assert.equal(h.shield, 24); // Mana start shield (8 * 3)
  assert.equal(h.abilityCd, 4); // WIS (5 - 4 * 0.25)
  assert.equal(h.crit, 0.25); // INT (0.05 + 5 * 0.04)
  assert.equal(h.pierce, 1); // INT >= 5

  // Cast Nova: Mana and INT add projectiles (8 + 2 + 2 = 12), WIS adds shield (25 + 16 = 41), CHA heals allies
  h.hp = 60;
  assert.equal(room.castAbility('h1'), true);
  assert.equal(room.state.projectiles.size, 12);
  assert.equal(h.shield, 65); // 24 + 41
  assert.equal(h.hp, 60 + 31); // CHA novaHeal = 15 + 4 * 4 = 31

  profiles.delete(code);
});
