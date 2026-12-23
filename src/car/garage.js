// Builds each car the first time it is asked for and keeps it: building one blocks the page for a moment.
import { buildArmored } from './armored.js';
import { buildGunner } from './gunner.js';
import { buildCar } from './model.js';

const BUILD = { yellow: buildCar, armored: buildArmored, gunner: buildGunner };

// light: cars with less detail, for phones.
export function createGarage(renderer, light) {
  const built = new Map();
  return {
    get(id) {
      if (!built.has(id)) built.set(id, BUILD[id](renderer, light));
      return built.get(id);
    },
  };
}
