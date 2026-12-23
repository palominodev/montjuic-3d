# Temporary power-ups
Nine collectable powers for the drive mode of the Montjuic map. Approved by the user on 2026-12-23.

## Specs
- S1 Powers float around the map. Driving over one adds it to a nine slot bar with icon and count. It comes back in the same place after 20 s.
- S2 Keys 1 to 9 spend one and the bar shows the time left. Several can be active at once; repeating an active one restarts its time. Every power lasts 30 s.
- S3 Effects, undone when the time ends: 1 shield (blue bubble, visual), 2 double load (full 60 bullet and 12 missile magazines), 3 quick reload (1 s and 3 s), 4 double damage (a target falls with 3 bullets, not 5), 5 invisibility (almost transparent car, visual), 6 speed (top speed x1.5, more acceleration), 7 three mines, 8 life (green glow, visual), 9 auto aim (shots go to the visible target closest to the crosshair).
- S4 F drops one mine behind the car. After 1 s it explodes if a target is within 7 m; otherwise it stays until drive mode ends. Mines not dropped within 30 s are lost.
- Out of scope: enemies, health bar, damage to the car, sound, touch controls.

## Tasks
- [x] T1 Power, magazine, speed and mine rules with tests (S1-S4)
- [x] T2 Pickups, effects, mines and bar on screen (S1-S4)

## Log
- L1 "vamos a crear powerup's temporales. Estos deben tener lo siguiente: Escudo, Doble Carga, Recarga rapida, Doble daño, Invisibilidad, Velocidad, 3 minas, Vida, MiraAutomatica"
- L2 User answers: no danger for now; powers are collected and stored; double load is double ammunition; mines are dropped with a key.
- L3 "Todos ponle 30d / 30s a todos": every power lasts 30 s, the life glow and the time to drop the mines included.
