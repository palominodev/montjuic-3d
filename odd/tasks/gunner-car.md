# Gunner car
A third car to choose, modelled on the user's reference image. Same rules as the other two. Approved by the user on 2026-12-23.

## Specs
- S1 The menu offers a third car, "Artillero", with its picture, for driving alone or in a match, also on the phone.
- S2 Look: metallic red sports coupe, two black stripes, black wheels, bull bar with winch, rocket pods at the front corners, two rotary guns and missiles on the hood, machine guns by the doors, blue energy cannon with missiles on the roof, launch tubes and wing at the back. No brand logos.
- S3 Bullets and missiles leave from its own weapons and its roof cannon follows the aim.
- S4 In a match everybody sees this car, with its bodywork in the player's colour and its stripes black. Alone it is red.
- Out of scope: own stats, new sounds, changes to the other two cars.

## Tasks
- [x] T1 Share the hull and weapon tools of the armored car, whose geometry stays identical
- [x] T2 Gunner model, with tests for tint and muzzles (S2-S4)
- [x] T3 Car choice in the menu and the match (S1, S4)

## Log
- L1 "crea este otro diseño de carro." (with a reference image)
- L2 User answers: the whole bodywork takes the player's colour; "Sí, procedé" to criteria C1-C4 (S1-S4).
- L3 Checked on screen: menu, solo drive (60 fps), shots, invisibility, a two player match and a phone-sized touch window (140,820 triangles). The armored car's geometry is identical to the one before this work.
- L4 The hull and tools were one commit of moved code (over 400 lines); the model and the menu are the second.
