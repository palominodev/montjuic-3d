# Combat car
Drivable armed car for the Montjuic 3D map. Approved by the user on 2026-12-23.

## Specs
- S1 "Conducir" shows a yellow sports car with black stripes like the reference: roof cannon, four front cannons, side missile pods, exposed mechanics, blue lights, five double-spoke wheels. Over 250,000 polygons, realistic paint and metal.
- S2 WASD or arrows accelerate, brake and steer. Wheels turn, the car follows the relief, collides with walls, the camera follows. A turbo jump crosses walls and moat; the castle stays intact.
- S3 Click or space fires bursts from a 30 round magazine. Empty, or with R, it reloads in 2 s and a bar shows it.
- S4 Right click or E launches missiles from the sides, with smoke and explosion. 6 missiles, 6 s reload.
- S5 Destructible targets around the map explode and give points; shots leave marks on walls and ground.
- Out of scope: sound, touch controls, attacking enemies, destructible castle, brand logos. The existing castle view is unchanged after leaving drive mode.

## Tasks
- [x] T1 Driving and weapon rules with tests (S2-S4)
- [x] T2 Car model (S1)
- [x] T3 Drive mode, targets and HUD (S1-S5)

## Log
- L1 "crea un carro con este diseño en 3D, alta definición de poligonos. Este carro debe poder conducirse por todo el mapa. disparar bala y misiles. Ambas cosas con tiempo de recarga"
- L2 User answers: turbo jump (no ramps); destructible targets; create history and register the project; criteria approved.
- L3 Trees fall when hit, so the wooded hillside can be driven; they stand again on leaving drive mode.
