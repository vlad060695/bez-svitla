// STUB — буде замінено агентом
export function init(game, loaded) {}
export function update(game, dt) {}
export const MISSIONS = [{ id: 'free', name: 'Вільна гра' }];
export function getMission(id) { return MISSIONS.find(m => m.id === id) || MISSIONS[0]; }
