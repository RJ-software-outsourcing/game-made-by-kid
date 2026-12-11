# Bolt Cup · Robot Rally

An English, touch-first 3D robot-building game. Name a combat robot, choose a chassis and buy equipment within the round budget. The two bots drive and use their weapons automatically.

## Play

Open the game from the repository’s game picker. To serve just the game on your computer, run the command below from the repository root and open [the garage](http://127.0.0.1:8135/).

```sh
python3 -m http.server 8135 --bind 127.0.0.1 --directory robot-rally
```

For a ready-to-play laser-versus-rocket match, open [the sparring ring](http://127.0.0.1:8135/?sparring=rockets) and tap **Fight**. For the claw-only Goldback Shrimp final, open [the Goldback sparring ring](http://127.0.0.1:8135/?sparring=goldback). Both practice links use temporary garages.

For an iPad on the same Wi-Fi, bind to the computer’s Wi-Fi address and open that address and port in Safari. Adding the game to the Home Screen gives it its own app window. Offline installation uses a service worker on HTTPS or localhost. The game ships its own models, textures, robot sounds and rendering library.

## In the garage

- **Body** offers six free chassis. Every card shows one strength and one weakness. For example, Knuckle takes bigger hits but moves slowly. Rover moves quickly but hits lightly. A chassis scales the base score and each part you fit. Knuckle uses 120% of the armor rating and 72% of the speed rating. **My stats** shows every active multiplier.
- **Tactics** offers four free fight styles. Rush in closes the gap for heavy hits. Circle moves around the rival to attack from the side. Guard saves charge to block and counter. Zigzag cuts across the ring, dodges and tries to hit twice. A fit label changes with the body and loadout. A well-matched style can deliver stronger hits and recover sooner. Between equally priced builds, power interrupts chasers, chasers work around shields and shields absorb power.
- **Parts** has six shelves. The timer improves **Quick hits**, wheels improve **Speed**, the battery improves **Battery** so a bot can fight longer between stops, plates improve **Armor**, the sight improves **Aim**, and the weapon improves **Hit strength**. Close and long range each have six weapons. Within either range a higher price buys more hit strength. The other five shelves give one point per coin before the body scales the gain. The preview shows exactly how many points your own robot gains. A weapon’s reach, a sight's field of view and a plate's weight also matter in a fight.
- Tap a part to preview it. Buy it, or swap by paying the difference and receiving the full value of the old part. **My parts** at the top of the garage lists everything you own and the refund for selling one or all of your parts. The radar stays on the robot preview. Tap it to see all six abilities and their values, compare the rival or sell a part. **Hear it** on the body, style and parts screens uses bundled recordings or the device voice for fitted part values and style advice.
- **Test drive** compares builds in the same eight seconds of a real match. After a loss, the coach tests affordable changes against the same rival before offering a refit. The result names what helped the rival win and opens the matching parts shelf.
- **Paint** changes your fighter's finish. Tap its name to rename it. **Fight** shows the next rival. You can scout its equipment, see the bracket or enter the ring.

Across the four rounds, nine enemy body designs carry 24 stat profiles. Flying, jumping, locking armor and a backwards tail flip each change how an opponent fights. The Goldback Shrimp attacks with its own two claws. Each new cup draws one of six kits per round. The same rival waits for a rematch after a loss or reload. **Bolt Cup → New cup** draws four different kits. The scout shows the rival’s ratings and the exact targets for the part you are trying.

| Round | Their strong / low stats | Your fight plan |
| --- | --- | --- |
| Round of 16 | 1 / 3 | Beat one low stat |
| Quarterfinal | 2 / 3 | Beat two low stats |
| Semifinal | 3 / 2 | Beat both lows and keep up with one strength |
| Final | 3 / 1 | Beat the last low stat and keep up with two strengths |

The scout shows the goal for each part and whether the current style is a **Good fit**. The low-stat targets are 68, 68, 70 and 72 through the four rounds, with a minimum lead of 12. Keeping up means coming within six points of a strength. Getting closer to an unfinished goal helps. Completing the plan with a matching style opens the rival’s armor even to a light weapon. With zero stat goals and a Hard fit style, blows bounce off intact plating. Change the free style or meet any one goal to get through.

## In the ring

Spring gloves land a close punch. Hammers sweep a wider arc. Close weapons are cheaper and hit harder. Rockets cross the ring and can miss a moving robot. The Laser Cannon marks a line in red before firing a bright beam along it. It hits only a fighter still in that line, and front-facing shields can block it.

An empty bot shows a large battery warning above its head and goes to the amber ring in its corner. On arrival, the ring turns blue and fills as the crew changes the pack. A green ring and full battery signal that the bot can attack and block again. A bigger battery lasts longer and swaps faster. Quick hits changes the time between attacks.

Daniel calls the action and Samantha answers using the outcome of that exchange. The ring log and the health and charge bars follow the same simulation. The original ring score plays under the voices. The championship opens with a two-bar brass call. The camera button changes viewpoints. Tap **Paths** to see the route a bot actually drove. **Key move** replays an exchange at half speed. Sound and commentary have independent controls under **How to play → Options**.

Matches use fixed 1/30-second simulation steps and play at three-quarter speed. A single exchange takes at most 25% of either health bar, or 18% in the final. Even simultaneous hits and shield counters share that limit. At the 48-second bell, the higher remaining health percentage wins. If neither bot has lost health, the defending rival keeps the round. A loss or draw keeps the same rival and budget. Each side gets 124, 161, 190 and 205 coins through the four rounds. Win all four to see your trophy or start another cup. Existing garages keep their purchased equipment, and historical replays use their original combat rules, pace and opponents.

## Performance and checks

[Read the current cup difficulty and full-budget championship results (繁體中文).](reviews/cup-difficulty.md)

[Read the rule 19 matchup, equipment-cost and first-round win tables (繁體中文).](reviews/counterplay-balance.md)

**How to play → Options → Run device check** measures five camera views on the current device. Each view watches the same piece of a bout. Results include FPS, 95th-percentile frame time and render scale. Save the CSV for draw calls and triangle counts. Add `?perf` to the game address for a live rendering readout.

```sh
node --test robot-rally/tests/*.mjs
node robot-rally/tools/check-balance.mjs
node robot-rally/tools/check-counterplay.mjs --samples=96 --seed=70191 --verify
node robot-rally/tools/check-cup-difficulty.mjs --samples=96 --seed=891635 --verify
node robot-rally/tools/check-cup-difficulty.mjs --finals --seed=891635 --verify
node robot-rally/tools/check-cup-draws.mjs --all
node robot-rally/tools/update-offline.mjs
node robot-rally/tools/update-offline.mjs --check
```

The balance check samples 60 legal loadouts per chassis and fight style in each round using a fixed seed, then tests opening-budget loadouts against the later rivals. The full cup audit visits every affordable chassis, tactic and six-slot combination at each round budget. Each build fights one reproducibly drawn rival of the six for that round. The report groups wins by opponent and plan completion. The offline release contains the game's imported modules and referenced artwork and recordings. Use `?offline` to enable the service worker during localhost testing.
