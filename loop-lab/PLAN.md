# Loop Lab · Forty-five field trials

KIP leaves the checkered gate, clears the machines and comes home. The player packs before launch for both possible tracks. The switch randomly opens an exit only when KIP reaches the junction.

## Course selection

The course title opens five difficulty tabs. Each has nine unrestricted trials, an actual track preview and progress marks. The first 30 trials retain their original save keys. Trials 07–09 introduce the new tools at each difficulty. The next button advances in tab order. Test bench runs all 676 machine and tool pairs on a close-up straight outside medal tracking. Try pair keeps both selectors visible during playback. Change a selector or tap its arrows to immediately try the new combination. Replay repeats the same pair. Done restores the previous course and its loadout.

The Tool guide lists every tool with a rendered machine thumbnail, slot cost and explanation. Each entry plays the real station on a single straight with a closer camera. The course and backpack stay intact during playback. Replay, Next demo, Tool guide and Done control the demonstration. Station clues still avoid naming the solution.

## How to design a station

1. Show a recognisable problem from the course camera. With the text and effects hidden, a player should be able to point to the part that needs attention and predict the tool from its everyday use.
2. Make the working parts explain the solution. Show the cause before KIP arrives, the tool acting on that exact part, and an unmistakable change that makes crossing safe. Keep that change visible while KIP passes.
3. Check for repeated solutions. Give the player a different physical action to reason about with each new pair. Verify the full track view, guide close-up, thumbnail, sounds and wrong-tool reactions together.

| Problem | KIP’s action | Visible result |
| --- | --- | --- |
| A train circles a level crossing | Raise the stop paddle | The engine brakes clear of the walking lane. The lights turn green. KIP walks over the return line. |
| A van leans on a flat tyre | Connect the pump and press three times | The tyre fills, the cab levels and the van rolls into a bay. |
| A boiler drives a press | Aim the freeze sprayer at the boiler | The piston stops driving the gears. Ice stays on the boiler and the press retracts. The connecting rod cools to bare steel towards the gears. |
| A ribbon stretches between poles | Close scissors on the ribbon | The cut ends droop away. |
| A tower balances on pairs of cards | Blow at its base with the hand fan | The bottom row slips, then the upper cards flutter down. |
| A rabbit blocks the path | Toss a carrot onto the grass | The rabbit hops aside and takes four bites. |
| A cloud rains over the track | Open an umbrella | Drops run off the canopy and KIP walks underneath. |

The additional matches in `fieldwork.mjs` pair a loose wheel with a screwdriver, a wilted sunflower with a watering can, a padlock with a key, autumn leaves with a broom, a winch with a crank, a blocked drain with a plunger, a sleeping teddy with an alarm clock, a bat cave with a flashlight, an incoming baseball with a wooden bat, a split pipe with repair tape and a confetti balloon with a push pin. Each has its own articulated model and action in `jobs.js`.

KIP swings the scrap off the deck in one motion and the pieces tumble to rest separately. The rabbit bites off four segments of carrot and leaves the greens on the grass. Falling rain, runoff and impact rings share droplet positions. The two rovers exchange bursts of blue and pink paint as the patrol car follows the weaving devil. These background effects do not affect course results.

All 650 off-diagonal pairs specify a physical response and a punch line in `outtakes.mjs`. The attempted tool drives KIP’s pose and the outgoing effect. The machine supplies the impact point, material, recoil and counterattack. KIP reacts and lets go before shutting down. The sound engine synthesizes original pitched robot calls, footfalls and machine sounds following the first user interaction. The sound switch remembers its state.

## Packing and running

The open backpack sits in the lower-left corner of the field. Later courses add a second stack inside the same bag. Drop a tool through the mouth above either compartment to watch it settle into one or two slots. Only the top card can be dragged out. Park it anywhere on the screen, move it between stacks, or tap to send it back to the tray. Release over the left or right half of the opening to load its stack. A drop against the bag body returns the card to its original place. Tapping a tool and then its opening also works. Both columns stay visible during the run.

KIP can draw a suitable tool from either exposed top. A tool stays highlighted while in use. Its slots become empty when KIP releases it during the throw. The spent tool lands beside the track for the rest of that run. The rabbit eats its carrot instead. If neither top matches, KIP tries the first available top card, starting with A. The machine reacts, the tool is spent and KIP falls back onto the deck. An empty bag leads straight to shutdown. **Repack** restores the launch arrangement. After a successful return, **Replay course** restores the original packing for the same puzzle. Run again for another random draw or rearrange its tools. The course picker records which fraction of a fork’s routes you have cleared.

Tap a station marker or the machine to read a physical clue. A fork has two lettered paths. Amber light circles the switch until KIP stops on the ring. Both routes have an equal chance. Only the arc and arrow at the selected exit turn green. The switch makes its choice independently of the loadout.

| First trial of each level | Slots | Puzzle |
| --- | --- | --- |
| First Flight | 3 | A live gap followed by a breakaway wall teaches reverse packing with two different-sized tools. |
| Tidal Locks | 4 | Cross water, open a shutter and cool the grate. Four tools compete for space and one stays behind. |
| Magnet Works | 3 + 2 | Wind, a shutter, a wall and a burner introduce independent stack tops. KIP can use either pack at any station. |
| Switchyard | 3 + 2 | Power the switchyard entrance, then take either the live gap or the water lock. Two large tools must be ready together. |
| Domino Relay | 4 + 4 | A live gap and burner lead to a fork. The quarry line starts at the breakaway wall. The gale line reaches the wind tunnel first. Both routes rejoin at a shutter before the domino finish. Six used tools fit into eight slots. |

## Motion and materials

The camera frames the whole course and orbits counterclockwise with distance traveled. Drag to change the viewing angle. Pinch or scroll to inspect a specific point, pan with two fingers or Shift-drag, and choose **Fit course** to return to the full track. KIP faces the player while packing, takes two turning steps before launch and looks down both paths while waiting at the fork. KIP slows at each station. For handheld gear, the lid of the selected pack opens and the nearest arm reaches into it. KIP passes small right-pack tools to the working hand. The hammer stays in the hand that drew it. After each crossing, the robot retrieves the spent tool and releases it with an arm swing. Both thumbs oppose articulated fingers. The drawing hand closes first, the working hand takes the handle, and the fingers open as the tool leaves the pack display. KIP also releases the seated battery. Both magnetic soles detach from their own feet and clasp together in the glove. Twin launchers unfurl foil streamers at the original gate while KIP waves beneath the confetti.

The float board launches from the glove and settles inside the lock before the rider lands. Its hull stays inside the pool at both banks. The water combines surface displacement, refraction through the waves onto the tiled basin floor and submerged drain, a bow wave, a spreading wake, two foam trails that linger behind the stern, three short-lived splash crowns, impact rings, angle-dependent studio reflections and airborne droplets. Three pairs of contacts send blue arcs across the floor of a recessed trench. KIP banks past the live gap and returns to the far deck. Twin jet plumes, lingering exhaust and ground wash follow the curved flight. The exhaust lights the chassis and the launch deck. Warm light from the grate follows the remaining flames as the spray advances. KIP holds the can in one hand and sweeps its hose with the other. Nine burner ports go out in the order the spray reaches them, each leaving a wet foam deposit and a puff of steam. KIP draws the hammer with the hand nearest the loaded compartment, lifts it outside that shoulder and shifts weight onto the front foot for two strikes on the matching wall mark. The broken slabs scatter toward the shoulders and stay down as KIP walks through and throws the hammer aside. An empty red gauge spans the unpowered gate. The seated cell feeds both conduits and five charge segments before the green gauge releases the shutter. In the wind tunnel, two fabric pennants show the direction of the gusts. The robot leans into the wind and its magnetic soles leave a short pulse at each planted foot. The striker tips the first domino. The row curves through a quarter turn so the last tile strikes the ball in line with the head pin.

Bolts and painted chevrons are projected onto the actual triangulated deck. Each sole takes its own ramp angle at footfall. The hips flex over the crest to keep the downhill heel in reach, and the contact shadow curves with the deck. A bounded particle pool handles exhaust, droplets, sparks and confetti. A patrol rover appears along different sides of the perimeter. Its roof lights switch on when the horned devil rover enters its field of view. Both cars have attached tyre-contact shadows. Static mechanical parts share batched geometry. The offscreen renderer and inventory tests cover the full run, both junction choices with unchanged packing, failure, repack and replay. A WebGL interruption pauses the run, reconstructs the studio light probe and resumes with the same loadout and position. Packing renders at 15 fps, running and camera gestures target 30 fps, and settled result screens use 10 fps. Dynamic shadows update separately. The field starts at up to 2× display density within a 3.2-million-pixel budget. Sustained slow frames lower the internal resolution, and repacking restores full detail. Hardware power and thermal behavior require a physical iPad.
