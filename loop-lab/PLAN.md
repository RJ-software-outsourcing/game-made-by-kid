# Loop Lab · Five field trials

KIP is a small field robot with one job. Leave the checkered gate, clear every station and come home. The player does the thinking before the run. Packing a bag in the right order is the puzzle.

## Playable design

Each station has a number, an obstacle and, on two-pack courses, a pack letter. Drag a physical tool from the floor onto KIP’s pack, or tap a tool and then a pack. A large tool fills two slots and comes out in one piece. KIP takes the top tool from the marked pack and uses it once. Tap a pack while planning to inspect its contents or remove the top tool.

The route switch can be changed before launch. Both paths are visible. Turning the switch updates the station signs and keeps the current loadout. A stopped run identifies the tool KIP needed and the one the pack supplied. Repack restores the starting loadout so the player can change just the part that went wrong.

| Course | Pack capacity | Design and puzzle |
| --- | --- | --- |
| 01 · First Flight | A 3 | An open gap and a climbing wall teach reverse packing in two moves. The exposed front straight makes takeoff and landing easy to watch. |
| 02 · Tidal Locks | A 4 | A hairpin leads from a water lock to a power shutter and a burner. A tempting spare jet pack competes for the space needed by the float board. |
| 03 · Magnet Works | A 3, B 2 | A folded route sends KIP into crosswinds, past a shutter, up a wall and through a burner. The signs alternate packs. Each stack has its own order. |
| 04 · Switchyard | A 3, B 3 | After a common wall, choose the high ridge with its air gap or the low canal with its water lock. The routes rejoin before the final shutter. |
| 05 · Domino Relay | A 4, B 4 | Six stations fold back through the field. Two shutters need separate cells, the fork offers a cliff or a wind tunnel, and the selected path determines which pack must supply the final striker. |

## Art and motion

The field uses the supplied white-studio reference. Dark patterned tread, beveled ivory shells, recessed side vents, bolts and amber direction marks define the track. KIP’s layered eye lenses, exposed neck, shoulder pistons, fingers and short articulated legs carry the same material palette into the close-ups.

| Tool | Slots | What the player sees |
| --- | --- | --- |
| Jet pack | 2 | KIP bends both knees, fires twin plumes, separates its feet in flight and absorbs the landing. |
| Grapple | 1 | A hook leaves KIP’s hand, catches the wall and draws the rope taut. KIP pulls up, plants a hand on the ledge and clears it. |
| Float board | 2 | KIP hops aboard, lowers its center of gravity and spreads its arms as the board carves across the lock and leaves ripples. |
| Foam can | 1 | KIP braces and directs a visible stream from the nozzle. The flames die down before it steps through. |
| Power cell | 1 | KIP places the cell into the pedestal socket. The indicator lights up, the shutter retracts overhead and the cell stays behind. |
| Mag boots | 2 | Shoe clamps engage and KIP leans into the fan bank, shortening its stride. |
| Striker | 1 | KIP draws an arm back and strikes the first tile. Eight hinged tiles fall in sequence and the exit barrier rises. |

## Implementation and iteration

1. Keep inventory and route rules independent of rendering. Use an identity for each tool copy, measure capacity in slots and snapshot both stacks at launch. Verify every route, rejected loads, wrong tools and retry behavior.
2. Generate each track from its own rounded centerline. Road castings, stations, steering and camera tracking sample that centerline by distance. The forks have physical junctions where the two branches meet.
3. Build motion around contact. Drive the walking cycle from distance, solve hip and knee angles against each planted foot, and blend into obstacle-specific poses. Synchronize shutters, extinguishing foam, grapple tension and falling tiles to those poses.
4. Play through the five courses in both camera modes. Check floor pickup and bag hit targets on narrow and landscape layouts. Review rendered close-ups at takeoff, clearance and landing for intersections or sudden pose changes.
5. Validate frame pacing, touch comfort and long-session stability on a physical iPad in the next device pass. Use the first player session to identify any obstacle that is hard to read before packing.
