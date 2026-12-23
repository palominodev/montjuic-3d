# Armored muscle car
A second car to choose, modelled on the user's reference image. Same rules as the yellow one. Approved by the user on 2026-12-23.

## Specs
- S1 The menu lets the player choose the yellow or the grey armored car before driving alone or joining a match.
- S2 Look: matte grey muscle car, riveted plates, two orange stripes, four round lamps, bull bar, off-road wheels, open hood hatches with missiles, rotary guns, twin roof turret, rocket launchers on the roof and sides. No brand logos.
- S3 Bullets and missiles leave from the weapons of the chosen car and its roof turret follows the aim. Ammunition, speed, health and powers equal the yellow car's.
- S4 In a match everybody sees each player's chosen car. The armored car stays grey and its stripes take the player's colour; the yellow car is tinted whole, as before. A missing or unknown choice means the yellow car.
- Out of scope: own stats per car, new sounds, changes to the yellow car.

## Tasks
- [x] T1 Chosen car travels through the match rules and server, with tests (S4)
- [x] T2 Armored car model, with tests for tint and muzzles (S2-S4)
- [x] T3 Drive mode, power-up looks and rivals work with either car (S3, S4)
- [x] T4 Car choice in the menu (S1)

## Log
- L1 "crea este otro diseño de carro." (with a reference image)
- L2 User answers: choose between both cars; the player's colour goes on the stripes; it fights the same, only the look changes.
- L3 "dale, procede" to criteria C1-C4 (S1-S4).
- L4 Checked on screen: menu, solo drive with both cars, leaving while invisible and changing car, and a three player match (61 fps). The yellow car's geometry is identical to the one before this work.
