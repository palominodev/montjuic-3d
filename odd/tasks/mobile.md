# Play from the phone
Touch controls, landscape layout and lighter graphics for "Conducir" and "Multijugador" on a phone in the same wifi.
Approved by the user on 2026-12-23. Branch `feat/celular`, port 4401.

## Specs
- S1 Drive: entering "Conducir" or "Multijugador" from a phone shows a stick on the left. Up accelerates, down brakes or reverses, sideways steers, in proportion to how far it is moved. On a computer everything stays the same.
- S2 Aim and shoot: dragging the right thumb moves the crosshair, which sticks a little to a near rival or target in view, never to invisible ones. Buttons for bullets, missiles, jump, mine and reload. Driving, aiming and shooting work at the same time, and aiming goes on without releasing the bullets button.
- S3 Screen: in landscape, health, ammunition, points, table and controls do not overlap, on a small and a large phone. Only the powers the player has are shown, used by tapping. In portrait a notice asks to turn the phone; a running match goes on meanwhile.
- S4 Together and smooth: a phone in the same wifi enters with the usual link and plays in the same match as computers. On the phone sharpness and shadows are reduced.
- S5 Full screen: a button in the menu and one while playing hide the browser bars; on a phone it starts by itself when entering to play. Where the browser does not allow it (iPhone), the menu explains how to open the game from the home screen, without bars.
- Out of scope: internet, vibration, sound, choosing graphics quality.

## Tasks
- [x] T1 Touch rules: stick, drag and soft aim, with tests (S1, S2), inline, 414c5f8
- [x] T2 Touch controls in drive mode, landscape layout, portrait notice, lighter graphics (S1-S4), inline, 414c5f8
- [x] T4 Full screen (S5), inline, 414c5f8
- [x] T3 Check on screen with simulated phones and a match against a computer (S1-S4), inline

## Log
- L1 "Ahora vamos a trabajar para que se pueda jugar desde el celular."
- L2 User answers: virtual stick; drag to aim with soft help; landscape only; same wifi as the computer.
- L3 Criteria C1 to C4 (S1 to S4) approved: "dale".
- L4 "agregale un modo pantalla grande para las partes del navegador no el ocupen espacio en la parte superior"
- L5 Decision: one car is 880,000 triangles plus its shadow, too many for a phone with four players. On the phone the car is built with less detail; on a computer it is unchanged.
- L6 Checked with simulated phones (667x331 and 932x430), several fingers at once, and a match of four with a computer. Found and fixed: a tap shorter than a frame did not fire, and full screen asked after building the car could be refused. Computer: same keys, mouse, car detail and shadows. Not checked: a real phone.
- L7 Reached through Tailscale from the user's phone; "merge y limpieza" approved. The armored car had reached main meanwhile: merged here, built with less detail on phones too, and checked on screen with both cars, a match and the computer version.
