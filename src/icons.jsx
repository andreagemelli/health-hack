// The one icon set for the world (gear, townsfolk, dungeon upgrades are stored by Phosphor name), the same Phosphor icons the Companion uses (phosphor-react-native).
// Gear stores an icon *name* in server/gear.js, so both surfaces draw the same piece the same way.
import {
  Asterisk, Barbell, BookOpen, Cloud, Coffee, Crosshair, Flag, Flower, FlowerLotus, Heart, Knife, Lightning, PaintBrush, ShieldCheckered, Sneaker, Storefront, Target, Crown, Diamond, Fire, HardHat, Heartbeat, Leaf, MagicWand, Moon, PawPrint,
  PersonSimpleRun, Shield, ShieldCheck, ShieldStar, Sparkle, Sun, Sword, Users, Waves, Wind,
} from '@phosphor-icons/react';

const GEAR = { Sword, Sun, Crosshair, MagicWand, Shield, ShieldCheck, ShieldStar, PawPrint, HardHat, Sparkle, Leaf, Crown, Wind, Waves, Diamond, Fire, PaintBrush, Flower, Knife, ShieldCheckered, Flag, Cloud,
  Coffee, FlowerLotus, Sneaker, Barbell, Storefront, Heart, Lightning, Asterisk, Target }; // + townsfolk (server/paris.js), dungeon upgrades (server/upgrades.js)
export const SLOT_ICON = { weapon: Sword, shield: Shield, head: Crown, cape: Wind };
export const ATTR_ICON = { strength: Barbell, dexterity: PersonSimpleRun, constitution: Heartbeat, wisdom: Moon, intelligence: BookOpen, charisma: Users };

export function GearIcon({ name, size = 22, ...rest }) {
  const I = GEAR[name] || Sword;
  return <I size={size} weight="fill" {...rest} />;
}
