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
  'spring',
  'prism',
  'frost',
  'chime',
  'fan',
  'magnet',
  'seed',
  'bubble',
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
BThe bar sends flight 01 straight back.
TFlight delayed by a tiny train.
HExtra heat. Extra steam. Extra trouble.
DThe choir hits a jet-high note.
TThe winch spins like a top.
ZScrap collection, express delivery!
TThe bunny orders a carrot, not a blow-dry.
TThe bees join the flight team.`,
  hammer: `ZThunder by special request.
-
WOne very expensive splash.
HThe hammer is now a waffle iron.
DThe door knocks back.
TThe wind wants a turn at bat.
DThe pins want a gentler game.
TThe bat hits back!
DThe driver honks twice as loud.
DThe press hits back on the next beat.
DThat note rang KIP’s bell.
DThe trolley rings like a bell.
ZThe pile adopts a new hammer.
DThe bunny drums along with its feet.
DThe bees vote to keep buzzing.`,
  board: `ZSurfing the current. Wrong current.
BThe board discovers vertical surfing.
-
HA perfectly grilled surfboard.
DThe gate declines the delivery.
TKIP invents indoor kiteboarding.
WThe ball takes up surfing.
TOne trip through the spin cycle.
WThat train is no ferry.
BThe press wants to iron the board.
DThe choir sings a sea shanty.
BThe rails feel a little dry.
BThe board hits a very rusty wave.
BThe bunny prefers snowboarding.
WThis is a hive, not a high tide.`,
  foam: `ZStatic cling with extra bubbles.
SThe wall gets a bubble bath.
SKIP washes the entire pool.
-
SThe gate grows a white moustache.
SThe wind returns the entire can.
SThe pins call for a towel.
TThe bar whips up a milkshake.
SThe little engine gets a free wash.
SThe boiler makes a bubble bath.
SThe choir sings through toothpaste.
SWheel wash complete. Still stranded.
SKIP finds six very clean screws.
SThe bunny gets a foamy tail.
SHoney with extra whipped cream!`,
  cell: `ZThe trench sends change.
DNo charging port in this brick.
WThe water meter is full.
HHot battery. Cold reception.
-
TThe tunnel enters turbo mode.
ZTen volts, zero points.
BThe bar bats the battery home.
ZThe tram orders a double charge.
ZNow the gauge is REALLY awake.
DThe choir goes electric.
ZNo plug on this ride!
ZEvery nut wants a recharge.
ZThe bunny already has batteries.
ZThe hive is buzzing at full power.`,
  boots: `ZBoth soles say bzzzt.
DWalking up walls needs practice.
WThese anchors come in pairs.
HHot feet! Hot feet!
ZKIP sticks to the doorbell.
-
BThose boots are two pins short.
BThe bar sweeps both feet.
BMagnetic boots, meet train tracks.
HThe boots come out freshly steamed.
DThe choir requests softer shoes.
BThe boots stick to the station.
ZThe boots find twelve new friends.
BThe bunny wins the hopping contest.
TThe bees fly circles around those boots.`,
  striker: `ZThe trench answers the doorbell.
DThe wall says nobody’s home.
WOne drum solo in the deep end.
HThe little drummer gets toasted.
DStill waiting for room service.
TThe wind strikes back.
-
BThe bar taps KIP out.
DThe bell rings. The train ignores it.
DThe stamp taps out a comeback.
DThe choir requests an encore.
DThe trolley thinks that was the bell.
DThe whole scrapyard joins the band.
DThe bunny taps back twice.
DThe hive answers the doorbell.`,
  spring: `ZLightning in a very small spring.
BThe wall doubles the bounce.
WThe splash gets a perfect ten.
HOne very hot trampoline.
BThe gate now has a doorstop.
TSideways is also a direction.
BThe ball learns to bounce.
-
BKIP forgot to jump the timetable.
BTwo springs disagree about up.
DThe choir discovers the boing note.
BKIP jumps. The trolley stays.
BThe bolts bounce in formation.
BThose ears have better springs.
BThe bees know how to go up, too.`,
  prism: `ZSeven colours of static.
DThe brick prefers beige.
WThe rainbow ends in a puddle.
HThe grate gets a sunburn.
ZThe door has no solar panels.
TThe rainbow blows away.
DBowling under disco lights!
TThe bar spins the colour wheel.
-
HKIP invents a solar boiler.
DThe choir only takes song requests.
DA rainbow ticket is not valid.
DThe junk sparkles. Still junk.
DThe bunny wants an orange rainbow.
DThe bees follow the brightest spot.`,
  frost: `ZFrozen lightning. Still prickly.
IAn ice brick on a brick wall.
IKIP makes a giant ice cube.
HSteam facial, full power!
IThe keyhole sneezes snow.
IIndoor blizzard warning!
IThe alley turns into a curling rink.
IThe bar serves a snow cone.
IThe express becomes a snowplow.
-
IThe high notes get the chills.
IThe cable freezes solid.
IThe bolts need tiny scarves.
IThe bunny refuses frozen dinners.
IThe hive serves frozen honey.`,
  chime: `ZThe live rails hum along.
DThe brick is tone-deaf.
WA very wet sound check.
HThe grate whistles for tea.
DThe doorbell is out of tune.
TThe whistle goes full siren.
DThe pins sing instead of falling.
BThe bar adds percussion.
DThe whistle wins the duet.
DThe pressure gauge dances off beat.
-
DThe wheel is a terrible conductor.
DA dozen rattling maracas.
DTwo very sensitive ears!
DThe bees start a louder band.`,
  fan: `ZKIP blows a fuse.
DThe brick refuses to budge.
WSea spray, special delivery.
HA much bigger barbecue.
TThe door enjoys the breeze.
TTailwind meets headwind.
TThe ball gets too much spin.
TThe bar makes a second fan.
TThe train blows its whistle back.
HHot air delivery for KIP!
DThe choir sings a windy solo.
-
TA miniature junk cyclone.
TThe bunny’s ears catch the breeze.
TThe bees enjoy the tailwind.`,
  magnet: `ZNorth pole meets power pole.
DNo iron. Plenty of irony.
WFishing for rusty bubbles.
HKIP pulls up a hot grate.
ZThe hinges pull harder.
TThe fan motor catches a friend.
ZThe pins are plastic. KIP is not.
BThe bar plays tug of war.
ZKIP sticks to the wrong rails.
ZThe press tries to hug the magnet.
DThe choir sings heavy metal.
ZKIP becomes the trolley’s fridge magnet.
-
ZThe bunny has a magnetic personality.
ZThe bees have their own compass.`,
  seed: `ZThe sprout gets a shocking haircut.
GThe wall grows sideburns.
WThe seed goes snorkelling.
HPopcorn! Wrong crop.
GThe door sprouts a welcome mat.
GThe wind plants KIP instead.
GThe alley sprouts a hedge.
GThe bar mows the new lawn.
GNext stop, the vegetable market!
GBoiled peas for lunch!
GThe choir gets a leafy audience.
GThe cable grows a bean stalk.
GA scrapyard full of daisies.
-
GThe bees think KIP is a flower.`,
  bubble: `ZPop goes the power supply.
SThe bricks are squeaky clean.
WThe pond blows a bigger bubble.
HThe bubbles come back toasted.
SThe gate sees a very round key.
SOne express bubble delivery.
SThe ball blows bubbles back.
SThe bar gets a soap moustache.
SThe train blows soap instead of steam.
WThe steam pops KIP’s ride.
DThe choir pops the high notes.
SThe trolley needs a bigger bubble.
SSoap and bolts everywhere.
SThe bunny sniffs a very soapy snack.
-`,
}
const reels = Object.fromEntries(
  cast.map((tool) => [
    tool,
    Object.fromEntries(
      scripts[tool]
        .split('\n')
        .map((line, i) => [
          cast[i],
          line === '-' ? null : { beat: beats[line[0]], caption: line.slice(1) },
        ]),
    ),
  ]),
)
export const outtake = (tool, machine) => reels[tool][machine]
export const mishapSeconds = 2.48
