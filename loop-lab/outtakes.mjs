import { jobKeys } from './fieldwork.mjs'
// Each row is the tool KIP tries. Columns are the machines it meets.
// The first character directs the physical gag, the rest is the punch line.
export const cast = [
  'jet',
  'hammer',
  'board',
  'foam',
  'cell',
  'boots',
  'striker',
  'pump',
  'signal',
  'frost',
  'snips',
  'fan',
  'magnet',
  'carrot',
  'umbrella',
  ...jobKeys,
]
export const beats = {
  Z: 'zap',
  D: 'dizzy',
  W: 'splash',
  H: 'soot',
  B: 'bounce',
  I: 'ice',
  G: 'garden',
  S: 'suds',
  T: 'twirl',
}
const scripts = {
  jet: `-
DThe wall wins by a nose.
WInstant hot tub. No swim trunks.
HNow there are TWO burners.
ZThe door charged KIP instead.
TA very short helicopter lesson.
BKIP bowls a perfect gutter ball.
HThe van gets a turbo roast.
TFlight delayed by a tiny train.
HExtra heat. Extra steam. Extra trouble.
HThe ribbon comes back gift-wrapped in smoke.
HThe house gets central heating.
ZScrap collection, express delivery!
TThe rabbit orders a snack with less wind.
WThe cloud gives the jets a cold shower.`,
  hammer: `ZThunder by special request.
-
WOne very expensive splash.
HThe hammer is now a waffle iron.
DThe door knocks back.
TThe wind wants a turn at bat.
DThe pins want a gentler game.
DThe hubcap rings like a gong.
DThe driver honks twice as loud.
DThe press hits back on the next beat.
BThe ribbon is a tiny slingshot.
DThe dealer hands KIP a joker.
ZThe pile adopts a new hammer.
DThe bunny drums along with its feet.
WThe cloud leaks even faster.`,
  board: `ZSurfing the current. Wrong current.
BThe board discovers vertical surfing.
-
HA perfectly grilled surfboard.
DThe gate declines the delivery.
TKIP invents indoor kiteboarding.
WThe ball takes up surfing.
BThe van tries to skateboard.
WThat train is no ferry.
BThe press wants to iron the board.
BThe board catches the finish line.
BThe board gets a royal flush.
BThe board hits a very rusty wave.
BThe bunny prefers snowboarding.
WThe waves are coming from above!`,
  foam: `ZStatic cling with extra bubbles.
SThe wall gets a bubble bath.
SKIP washes the entire pool.
-
SThe gate grows a white moustache.
SThe wind returns the entire can.
SThe pins call for a towel.
SFree car wash. Still flat.
SThe little engine gets a free wash.
SThe boiler makes a bubble bath.
SThe ribbon gets a rinse cycle.
SThe cards need a new dry cleaner.
SKIP finds six very clean screws.
SThe bunny gets a foamy tail.
SThe forecast calls for shampoo.`,
  cell: `ZThe trench sends change.
DNo charging port in this brick.
WThe water meter is full.
HHot battery. Cold reception.
-
TThe tunnel enters turbo mode.
ZTen volts, zero points.
ZThe headlights are very impressed.
ZThe train orders a double charge.
ZNow the gauge is REALLY awake.
ZThe ribbon wins a battery-powered bow.
ZThe ace gets an electric shuffle.
ZEvery nut wants a recharge.
DThe bunny checks KIP for batteries.
ZKIP invents portable lightning.`,
  boots: `ZBoth soles say bzzzt.
DWalking up walls needs practice.
WThese anchors come in pairs.
HHot feet! Hot feet!
ZKIP sticks to the doorbell.
-
BThose boots are two pins short.
BThe boots stick to the bumper.
BMagnetic boots, meet train tracks.
HThe boots come out freshly steamed.
BThe ribbon ties the boots together.
BThe boots stick to the wrong suit.
ZThe boots find twelve new friends.
BThe bunny wins the hopping contest.
WBoth boots fill up like buckets.`,
  striker: `ZThe trench answers the doorbell.
DThe wall says nobody’s home.
WOne drum solo in the deep end.
HThe little drummer gets toasted.
DStill waiting for room service.
TThe wind strikes back.
-
DThe horn answers with a toot.
DThe bell rings. The train ignores it.
DThe stamp taps out a comeback.
DThe ribbon plays a bass note.
DThe cards call for a quieter drummer.
DThe whole scrapyard joins the band.
DThe bunny taps back twice.
WThe raindrops drum on KIP’s head.`,
  pump: `ZThe pump handle gets a perm.
BThe wall has no air valve.
WThe pool burps right back.
HInstant bellows. Bigger flames!
BThe door pumps the handle back.
TThe wind inflates KIP instead.
BOne very bouncy bowling ball.
-
BThe whistle gets an extra puff!
HThe pressure gauge runs out of numbers.
BThe ribbon blows a raspberry.
BThe pump deals air to one card.
BAll that air and the nuts are still loose.
BThose ears have plenty of bounce.
WThe cloud puffs up and rains harder.`,
  signal: `ZThe sparks run a red light.
DThe wall has already stopped.
WThe waves roll right through the stop.
HThe flames think red means go.
DThe gate obeys a little too well.
TThe paddle becomes a tiny sail.
DThe pins were standing still already.
DThe van stopped hours ago.
-
DThe press stamps the sign flat.
DThe ribbon stops. So does KIP.
DThe king orders KIP to halt.
DThe scrap pile stays put. Good job?
DThe bunny freezes right in the lane.
WThe rain ignores every traffic rule.`,
  frost: `ZFrozen lightning. Still prickly.
IAn ice brick on a brick wall.
IKIP makes a giant ice cube.
HSteam facial, full power!
IThe keyhole sneezes snow.
IIndoor blizzard warning!
IThe alley turns into a curling rink.
IFrozen flat is still flat.
IThe express becomes a snowplow.
-
IAn instant frozen bow tie.
IThe deck freezes into a single card.
IThe bolts need tiny scarves.
IThe bunny refuses frozen dinners.
IThe forecast changes to hail.`,
  snips: `ZThat snip has quite a spark.
DThe scissors lose to rock.
WKIP cuts the waves in half. Briefly.
HThe blades get a fiery polish.
DThe scissors miss the keyhole by a mile.
TA free haircut for the wind.
DThe pins ask for a trim off the top.
DThe tyre hides its valve.
DThe conductor punches a round-trip ticket.
DThe press flattens both handles.
-
DThe dealer refuses to cut the deck.
DThe scrap heap claims a shiny new pair.
DThe rabbit politely declines a haircut.
WKIP cuts exactly one raindrop.`,
  fan: `ZKIP blows a fuse.
DThe brick refuses to budge.
WSea spray, special delivery.
HA much bigger barbecue.
TThe door enjoys the breeze.
TTailwind meets headwind.
TThe ball gets too much spin.
TA breeze tickles the outside of the tyre.
TThe train blows its whistle back.
HHot air delivery for KIP!
TThe ribbon waves hello and stays tied.
-
TA miniature junk cyclone.
TThe bunny’s ears catch the breeze.
TThe rain now falls sideways.`,
  magnet: `ZNorth pole meets power pole.
DNo iron. Plenty of irony.
WFishing for rusty bubbles.
HKIP pulls up a hot grate.
ZThe hinges pull harder.
TThe fan motor catches a friend.
ZThe pins are plastic. KIP is not.
ZThe hubcap comes along for the ride.
ZKIP sticks to the wrong rails.
ZThe press tries to hug the magnet.
ZThe poles pull harder than the ribbon.
DThose clubs are made of paper.
-
DThe bunny has a magnetic personality.
WThe magnet finds every drop of rust.`,
  carrot: `ZA very bright orange night-light.
GThe wall grows carrot eyebrows.
WThe carrot goes snorkelling.
HRoasted carrot for one!
GThe door orders a side salad.
TThe wind returns the snack by air.
BThe carrot rolls into the gutter.
GThe van is hungry for air.
GNext stop, the vegetable market!
HSteamed carrots are on the menu.
GThe judges award a carrot a red ribbon.
GThe queen orders carrot cake.
GThe bolts start a vegetable patch.
-
GThe carrot enjoys a good watering.`,
  umbrella: `ZThe sparks climb up the handle.
BThe umbrella folds on contact.
WKIP discovers a leaky boat.
HA very short day at the beach.
DThe umbrella gets stuck in the socket.
TInside out and ready for takeoff!
BThe ball bounces off the canopy.
TThe tyre stays flat in the shade.
TThe express turns the umbrella inside out.
WThe press folds the umbrella for KIP.
TThe ribbon ties a bow around the handle.
TThe house gets a roof extension.
ZMetal ribs attract a crowd.
DThe bunny settles down for a shady nap.
-`,
}
const reels = Object.fromEntries(
  cast.map((tool) => [
    tool,
    Object.fromEntries(
      (scripts[tool] ?? '-')
        .split('\n')
        .map((line, i) => [
          cast[i],
          line === '-' ? null : { beat: beats[line[0]], caption: line.slice(1) },
        ]),
    ),
  ]),
)
// A tool sets up a gag and the obstacle answers it. Keep these beats
// separate so the animation follows the tool and the object it touches.
const setup = [
  'Liftoff!',
  'Knock knock!',
  'Surf’s up!',
  'Foam delivery!',
  'Full charge!',
  'Boots on!',
  'Tap tap!',
  'More air!',
  'Stop right there!',
  'Ice delivery!',
  'Snip snip!',
  'Big gust!',
  'Magnet on!',
  'Snack time!',
  'Umbrella up!',
  'One extra turn!',
  'Shower time!',
  'Click!',
  'Sweep!',
  'Round and round!',
  'Pop!',
  'Wake up!',
  'Spotlight!',
  'Batter up!',
  'All wrapped up!',
  'Tiny prick!',
]
const replies = [
  'The sparks tickle KIP.',
  'The bricks win again.',
  'KIP takes a bath.',
  'KIP comes out toasted.',
  'The socket hiccups.',
  'The wind takes it for a spin.',
  'All the pins applaud.',
  'The van honks for help.',
  'The train whistles goodbye.',
  'KIP gets a steam bath.',
  'The ribbon catapults KIP.',
  'The joker laughs.',
  'The bolts all rattle.',
  'The rabbit thumps twice.',
  'The cloud rains harder.',
  'The wheel wobbles even more.',
  'The flower sneezes.',
  'The padlock laughs and clicks back.',
  'The leaves dance around KIP.',
  'The winch spins KIP instead.',
  'The drain burps.',
  'The bear snores even louder.',
  'The bats start a wave.',
  'The ball bounces off KIP.',
  'A cold shower for KIP!',
  'The balloon bounces back.',
]
const reactions = 'ZDW HZTD BDH B DDDW BDDBG WDTBWB'.replaceAll(' ', '')
for (const [i, k] of cast.entries())
  for (const [j, m] of cast.entries()) {
    if (i === j) {
      reels[k][m] = null
      continue
    }
    if (reels[k][m]) continue
    reels[k][m] = { beat: beats[reactions[j]], caption: setup[i] + ' ' + replies[j] }
  }
export const outtake = (tool, machine) => reels[tool][machine]
export const mishapSeconds = 2.48
