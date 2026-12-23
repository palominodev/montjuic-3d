# Multiplayer
Free-for-all for up to 4 players on the Montjuic map, through a server on the local network, plus a tenth power: the locator.
Approved by the user on 2026-12-23. Branch `feat/multijugador`, port 4401.

## Specs
- S1 Join: opening the server link, typing a name and pressing "Multijugador" puts the player in the castle with a car of its own colour. Up to 4 players; the fifth sees "Partida llena".
- S2 See each other: driving, jumping, shots, missiles and mines of a player show live for the others, with the name above the car. When someone leaves, the car disappears and the match goes on.
- S3 Damage: 100 health with a bar on screen. A bullet takes 5; a missile or mine up to 50 depending on distance. At zero the car explodes and comes back after 3 s at another point, with 2 s of protection.
- S4 Win: each destroyed car is 1 point, with the table on screen. First to 10, or most points after 5 minutes. The result is shown and another match starts.
- S5 Locator: tenth power, key 0, two pickups on the map, lasts 60 s (every other power stays at 30 s). Marks each rival on screen with its distance, through walls, and with an arrow at the edge when out of view. Only its user sees it. An invisible rival is not marked. In "Conducir" it marks the standing targets in view, plus one arrow to the nearest out of view.
- S6 Powers in multiplayer: shield stops all damage; life heals fully; double damage doubles damage; invisibility hides car and name from the others and auto aim ignores it. Pickups are shared: taken by one, gone for all until they return after 20 s.
- S7 The 24 targets are not in multiplayer. "Conducir" keeps working as before, also from the file opened with a double click.
- Technical decision: the server owns health, points, powers and pickups; each client computes the movement of its own car.
- Out of scope: publishing on the internet, accounts, chat, phones, collision damage between cars, computer rivals.

## Tasks
- [x] T1 Locator rule and on-screen marks in "Conducir" (S5, S7), inline, f50f2f7 (on-screen look checked in T5)
- [x] T2 Match rules: health, damage, respawn, points, end of match (S3, S4, S6), inline, a22f718
- [x] T3 Server and messages: join, full match, relay, leave, shared pickups (S1, S2, S6), inline, 9bef79c
- [x] T4 Client: join screen, rival cars, health, table and result (S1-S7), inline, 2c87d81
- [x] T5 Two players at once on screen, full tests, build (S1-S7), inline, checked at 0747238

## Log
- L1 "Vamos a agregar el modo multijugador. Que opciones tengo?"
- L2 User answers: server, first on the local network; free-for-all; up to 4 players.
- L3 "Tambien agrega un powerup: localizador"
- L4 User answers: marks on screen; invisibility beats the locator; criteria C1 to C5 and proposed rules approved ("Sí, empezá").
- L5 "ese dura 1min": the locator lasts 60 s.
- L6 Checked with two browsers: join, names, bullets, missile, mine, respawn, locator, invisibility, full match, leaving and lost connection. Respawn points moved away from pickups, which were being collected on arrival.
- L7 Independent check found 8 faults, each reproduced and fixed: malformed number stopped the server, mines unseen by late players, rival copied while the player was invisible, respawn at the same point, unstable test, clock kept after everybody left, winner without name, busy port. In "Conducir" 24 arrows piled up at the edge, so only the nearest stays.
- L8 Final check on screen: late join, invisibility against auto aim, names and locator, result, and "Conducir" from the file. Not checked: two different computers, four cars drawn at once.
