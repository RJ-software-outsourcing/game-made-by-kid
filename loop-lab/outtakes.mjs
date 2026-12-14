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
DThe first domino is KIP.
BThe bar sends flight 01 straight back.
TToo fast for the speed of light.
HToasted marshmallow mode.
DThe choir hits a jet-high note.
TOne rocket-powered weather vane.
ZScrap collection, express delivery!
GThe garden grew a rocket salad.
BThe rollers stamp RETURN TO SENDER.`,
  hammer: `ZThunder by special request.
-
WOne very expensive splash.
HThe hammer is now a waffle iron.
DThe door knocks back.
TThe wind wants a turn at bat.
BAll the tiles ducked.
TThe bat hits back!
DThree little rainbows circle KIP.
HFreshly forged toast.
DThat note rang KIP’s bell.
TThe sails bat it straight back.
ZThe pile adopts a new hammer.
GThe flowerbed springs a leek.
BPinball! KIP is the ball.`,
  board: `ZSurfing the current. Wrong current.
BThe board discovers vertical surfing.
-
HA perfectly grilled surfboard.
DThe gate declines the delivery.
TKIP invents indoor kiteboarding.
BThe dominoes surf back.
TOne trip through the spin cycle.
DThe rainbow takes a beach day.
HThe board orders extra hot sauce.
DThe choir sings a sea shanty.
TKIP becomes the seventh sail.
BThe board hits a very rusty wave.
GThe deck sprouts a little lawn.
BThe rollers return the rental.`,
  foam: `ZStatic cling with extra bubbles.
SThe wall gets a bubble bath.
SKIP washes the entire pool.
-
SThe gate grows a white moustache.
SThe wind returns the entire can.
SThe tiles are tucked in for bed.
TThe bar whips up a milkshake.
SThe rainbow needs a towel.
HSteamed buns, coming right up!
SThe choir sings through toothpaste.
SThe sails make whipped cream.
SKIP finds six very clean screws.
GThe daisies ask for a rinse.
SThe rollers start a car wash.`,
  cell: `ZThe trench sends change.
DNo charging port in this brick.
WThe water meter is full.
HHot battery. Cold reception.
-
TThe tunnel enters turbo mode.
ZThe tiles light up in protest.
BThe bar bats the battery home.
ZThe gate flashes a family photo.
HOne extra spicy power bank.
DThe choir goes electric.
TKIP powers a tiny tornado.
ZEvery nut wants a recharge.
GThe garden grows a plug plant.
ZFully charged electric hairbrush.`,
  boots: `ZBoth soles say bzzzt.
DWalking up walls needs practice.
WThese anchors come in pairs.
HHot feet! Hot feet!
ZKIP sticks to the doorbell.
-
DKIP starts a one-bot marching band.
BThe bar sweeps both feet.
TTwo tiny disco shoes.
HThe soles are now grilled cheese.
DThe choir requests softer shoes.
TThe boots dance the windmill waltz.
ZThe boots find twelve new friends.
GTwo very small flowerpots.
BThe pins tickle both soles.`,
  striker: `ZThe trench answers the doorbell.
DThe wall says nobody’s home.
WOne drum solo in the deep end.
HThe little drummer gets toasted.
DStill waiting for room service.
TThe wind strikes back.
-
BThe bar taps KIP out.
DThe light answers in Morse code.
HSizzling cymbal solo!
DThe choir requests an encore.
TThe sails conduct at double speed.
DThe whole scrapyard joins the band.
GA knock wakes the bean sprouts.
BA very bumpy xylophone.`,
  spring: `ZLightning in a very small spring.
BThe wall doubles the bounce.
WThe splash gets a perfect ten.
HOne very hot trampoline.
BThe gate now has a doorstop.
TSideways is also a direction.
BKIP jumps the queue.
-
DThe rainbow needs a higher ceiling.
HThe spring loses its temper.
DThe choir discovers the boing note.
TThe sails wind the spring backwards.
BThe bolts bounce in formation.
GSpring has sprung. Literally.
BThe pins start a bounce contest.`,
  prism: `ZSeven colours of static.
DThe brick prefers beige.
WThe rainbow ends in a puddle.
HThe grate gets a sunburn.
ZThe door has no solar panels.
TThe rainbow blows away.
DDisco night at the domino club.
TThe bar spins the colour wheel.
-
HThe rainbow melts into sherbet.
DThe choir only takes song requests.
TThe sails paint a spin picture.
DThe junk sparkles. Still junk.
GThe flowers turn to face KIP.
DThe pins put on a light show.`,
  frost: `ZFrozen lightning. Still prickly.
IAn ice brick on a brick wall.
IKIP makes a giant ice cube.
HSteam facial, full power!
IThe keyhole sneezes snow.
IIndoor blizzard warning!
IThe tiles freeze in place.
IThe bar serves a snow cone.
ISeven flavours of shaved ice.
-
IThe high notes get the chills.
IThe sails fling snowballs.
IThe bolts need tiny scarves.
IThe garden skips to winter.
IFrozen rollers make a slushie.`,
  chime: `ZThe live rails hum along.
DThe brick is tone-deaf.
WA very wet sound check.
HThe grate whistles for tea.
DThe doorbell is out of tune.
TThe whistle goes full siren.
DThe dominoes clap out of time.
BThe bar adds percussion.
DColours cannot hear you, KIP.
HThat bass line is molten.
-
TThe windmill plays air guitar.
DA dozen rattling maracas.
GThe seedlings love a lullaby.
DThe rollers remix the tune.`,
  fan: `ZKIP blows a fuse.
DThe brick refuses to budge.
WSea spray, special delivery.
HA much bigger barbecue.
TThe door enjoys the breeze.
TTailwind meets headwind.
TThe tiles wave back.
TThe bar makes a second fan.
TThe light does a loop.
HKIP preheats the whole room.
DThe choir sings a windy solo.
-
TA miniature junk cyclone.
GThe pollen comes straight back.
BThe pins spin even faster.`,
  magnet: `ZNorth pole meets power pole.
DNo iron. Plenty of irony.
WFishing for rusty bubbles.
HKIP pulls up a hot grate.
ZThe hinges pull harder.
TThe fan motor catches a friend.
DOnly the table legs move.
BThe bar plays tug of war.
DThe rainbow has no north pole.
HLiquid metal is a little too hot.
DThe choir sings heavy metal.
TKIP finds the spinning axle.
-
GThe garden is low on iron.
BThe rollers collect fridge magnets.`,
  seed: `ZThe sprout gets a shocking haircut.
GThe wall grows sideburns.
WThe seed goes snorkelling.
HPopcorn! Wrong crop.
GThe door sprouts a welcome mat.
GThe wind plants KIP instead.
GThe dominoes grow tiny hats.
GThe bar mows the new lawn.
GThe seedlings chase the light.
HThe seed turns into instant toast.
GThe choir gets a leafy audience.
GThe sails scatter the harvest.
GA scrapyard full of daisies.
-
GThe rollers toss a fresh salad.`,
  bubble: `ZPop goes the power supply.
SThe bricks are squeaky clean.
WThe pond blows a bigger bubble.
HThe bubbles come back toasted.
SThe gate sees a very round key.
SOne express bubble delivery.
SAll the dots turn into bubbles.
SThe bar gets a soap moustache.
SThe gate orders a clearer lens.
HThe lava burps back.
DThe choir pops the high notes.
SThe windmill becomes a bubble factory.
SSoap and bolts everywhere.
GThe daisies take a bubble bath.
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
