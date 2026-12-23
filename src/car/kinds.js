// Cars to choose from. No three.js here: the match server uses it too.
export const CARS = [{ id: 'yellow', name: 'Deportivo' }, { id: 'armored', name: 'Blindado' }, { id: 'gunner', name: 'Artillero' }];

// A missing or unknown choice means the yellow car.
export const carOf = (id) => (CARS.some((c) => c.id === id) ? id : 'yellow');
