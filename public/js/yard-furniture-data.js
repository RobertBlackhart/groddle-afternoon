/**
 * THE PIECES THAT MAY STAND OUT IN THE YARD (ours, report #1189; Austin 2026-12-13: "outdoor list by style, not class").
 *
 * Glitch had no outdoor furniture (a home's yard took only Cultivate's classes). Here a style may stand in your
 * house's back yard and your treehouse's garden yard when its art looks right in the open air: logs, stumps,
 * mushrooms, plants, garden benches, lamps that grow from the ground. Each entry was chosen by looking at its
 * rendered art (assets/sprites/furniture/upgrades/<class>/<id>@3x.webp; names from glitch-GameServerJS
 * items/catalog_furniture.js via tools/furniture-upgrades). Left out on purpose: anything indoor-looking
 * (cushioned or quilted seats, beds, rugs, screens, paintings, wall and ceiling pieces: the Firebog Lantern
 * hangs from a ceiling, the Lion Head Fountain and the Blue Bonnet Mushroom Lamp from a wall) and ALL storage
 * (cabinets, chests, display boxes, shelves, bookcases: anything that holds items).
 * tests/yard-furniture.test.js fails if a storage class or a wall, ceiling or rug piece is listed.
 *
 * A Fireplace goes out in any style: in the yard it becomes its Camp Fire Pit (720, free) and takes its own style
 * back inside (js/home-campfire.js yardStyleFor). '' is a class's plain (unstyled) piece.
 *
 * Pure data: no imports.
 */
export const YARD_FURNITURE = Object.freeze({
  furniture_bench: Object.freeze({
    // Bench: the plain one, bare planks on four plank legs, a park bench.
    '': 'Bench',
    // Mossy Uralia Log Bench: a mossy log with little mushrooms on it.
    629: 'Mossy Uralia Log Bench',
    // Firebog Green Bench: a low green slatted bench on wooden legs.
    334: 'Firebog Green Bench',
    // Pea Bench: a split pea pod with its peas.
    524: 'Pea Bench',
    // Striped Snake Bench: a striped snake lying along the ground.
    124: 'Striped Snake Bench',
    // Whale Bench: a little blue whale to sit on.
    161: 'Whale Bench',
    // Hot Diggity Dog Bench: a hot dog in its bun, a picnic bench.
    515: 'Hot Diggity Dog Bench',
  }),
  furniture_stool: Object.freeze({
    // Chanterelle Tuffet: a chanterelle mushroom in a tuft of grass.
    440: 'Chanterelle Tuffet',
    // Firebog Green Stool: a round seat on bamboo legs.
    354: 'Firebog Green Stool',
    // Rook Egg Stool: an egg in a nest of twigs.
    111: 'Rook Egg Stool',
  }),
  furniture_table: Object.freeze({
    // Uralia Tree Table: a cut tree stump with its blue moss top.
    631: 'Uralia Tree Table',
    // Firebog Green Table: a round slatted top on bamboo legs.
    335: 'Firebog Green Table',
  }),
  furniture_coffeetable: Object.freeze({
    // Log Cabin Coffee Table: a rough plank table on log legs.
    54: 'Log Cabin Coffee Table',
    // Stanley Stub Coffee Table: a mossy tree stump with its roots.
    437: 'Stanley Stub Coffee Table',
    // All Terrain Coffee Table: slabs of grey stone.
    438: 'All Terrain Coffee Table',
  }),
  furniture_sidetable: Object.freeze({
    // Log Cabin Side Table: rough log timber (two drawers drawn on, holding nothing).
    89: 'Log Cabin Side Table',
    // Uralia Tree Side Table: a stump with its blue moss top.
    630: 'Uralia Tree Side Table',
    // Forest Vines Side Table: a stump wrapped in vines.
    497: 'Forest Vines Side Table',
  }),
  furniture_fireplace: Object.freeze({
    // Firebog Fireplace: a freestanding mud kiln dome with firewood stacked outside.
    395: 'Firebog Fireplace',
    // Solid Stone Fireplace: rough stacked stones forming an outdoor hearth.
    413: 'Solid Stone Fireplace',
    // Uralia Fireplace: a freestanding open-air Uralia hearth with leafy chimney.
    715: 'Uralia Fireplace',
    // Cozy Country Fire Oven: a freestanding brick outdoor fire oven.
    716: 'Cozy Country Fire Oven',
    // Camp Fire Pit: stones round a fire under a log frame (indoor-only Fireplaces wear this out in the yard).
    720: 'Camp Fire Pit',
    // Foresty Fireplace: a woven forest branch hearth on flat stepping stones.
    721: 'Foresty Fireplace',
  }),
  furniture_floorlamp: Object.freeze({
    // Orange Bonnet Mushroom Lamp: glowing mushrooms on a mossy stem.
    430: 'Orange Bonnet Mushroom Lamp',
    // Crimson Uralia Tree Lamp: a dark Uralia tree with red glowing caps.
    638: 'Crimson Uralia Tree Lamp',
    // Azure Uralia Tree Lamp: a dark Uralia tree with blue glowing caps.
    639: 'Azure Uralia Tree Lamp',
    // Firefly Jar Floor Lamp: a firefly jar on a crooked stick, a garden torch.
    355: 'Firefly Jar Floor Lamp',
    // Vine Ripe Floor Lamp: a flower on a curling green vine.
    422: 'Vine Ripe Floor Lamp',
  }),
  furniture_tablelamp: Object.freeze({
    // Mushroom Lamp: a big red spotted toadstool.
    282: 'Mushroom Lamp',
    // Uralia Tree Lamp: a small Uralia tree with a glowing blue cap.
    633: 'Uralia Tree Lamp',
  }),
  furniture_roomdeco: Object.freeze({
    // Barrel: a wooden barrel (closed; it holds nothing).
    686: 'Barrel',
    // Modest Mushroom Forest: a cluster of toadstools in the grass.
    436: 'Modest Mushroom Forest',
    // Decorative Dead Tree: a bare twisted tree.
    663: 'Decorative Dead Tree',
    // Alakol Willow Plant: a willow sprig in a small pot.
    137: 'Alakol Willow Plant',
    // Firebog Willow Plant: a leafy plant in a woven basket.
    331: 'Firebog Willow Plant',
    // Pipe Potted Plant: a spiky plant growing from a green pipe.
    683: 'Pipe Potted Plant',
    // Uralia Tree: a thin dark tree with blue caps.
    634: 'Uralia Tree',
    // Firebog Cattails: cattails in a clay pot.
    623: 'Firebog Cattails',
    // Red Mushroom: a big red toadstool.
    684: 'Red Mushroom',
    // Green Mushroom: a big green toadstool.
    685: 'Green Mushroom',
    // Red Turtle Shell Sprout: a sprout from a red spotted shell.
    682: 'Red Turtle Shell Sprout',
    // Green Turtle Shell Sprout: a sprout from a green spotted shell.
    705: 'Green Turtle Shell Sprout',
    // Grounded Uralia Creatures: three blue rock creatures.
    640: 'Grounded Uralia Creatures',
    // Firebog Fishing Poles: fishing poles leaning on their stand.
    333: 'Firebog Fishing Poles',
    // Floor Hurdle: a jumpable track-and-field hurdle (Lab Tier 1).
    402: 'Floor Hurdle',
  }),
  glitchmas_tree: Object.freeze({
    // Glitchmas Tree: the felt Glitchmas Tree keepsake (#1492, allowed in back yards and root cellars).
    '': 'Glitchmas Tree',
  }),
});
