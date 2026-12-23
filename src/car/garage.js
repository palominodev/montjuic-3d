// Builds each car the first time it is asked for and keeps it: building one blocks the page for a moment.
import { buildArmored } from './armored.js';
import { buildCar } from './model.js';

const BUILD = { yellow: buildCar, armored: buildArmored };

export function createGarage(renderer) {
  const built = new Map();
  return {
    get(id) {
      if (!built.has(id)) built.set(id, BUILD[id](renderer));
      return built.get(id);
    },
  };
}
