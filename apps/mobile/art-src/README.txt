Combat artwork

Run npm run export-art from apps/mobile after editing character or item SVGs. Keep the generated
assets/art PNGs and src/combat/art/manifest.ts with the sources. The app can
load them directly. See ui/README.txt for the separate interface art exporter.
Character and item viewBoxes are in right-facing rig coordinates, eight pixels
per unit. Leave a transparent gutter around the ink. The origin is between
the boots. Keep joint pivots in rigs.ts and equipment assignments in equipment.ts.

HERO_RIG wears underclothes. Use dress(HERO_RIG, 'hero', loadout) to add gear.
classLoadout combines the selected CLASS_KITS entry with a HERO_LOADOUTS
outfit. See icons/README.txt for the class paintings, badges and effects. A null slot removes the
item. Fully covering torso and leg overlays skip the hidden base sprite.
Sleeves and bracers draw over the moving bare arm. Each item lists the parts
it completely covers in coversBase.

The human appearance lives on rig.appearance. Each of hair, beard (the
moustache) and face is an optional PartId. Omit a layer to hide it. Eyes
remain separate so all expressions work with any combination. To recolour
the artwork, copy the rig and set appearance.tints, for example

  { hair: [0.35, 0.41, 0.75], beard: [0.86, 0.6, 0.48], face: [1, 0.82, 0.82] }

These are RGB multipliers. Unset hair and beard use the original colours.
Face inherits rig.skin unless explicitly overridden. Equipment is unaffected.

The grip draws over the held item. The illustrated fist centres are (-6,-49)
for the hero and (-6,-41) for goblins. The goblins share body art and use
per-rig colour adjustments. Eyes, teeth, clothing, capes and hats are separate.
The three presets use painted busts in assets/ui. Custom faces, colours
and unrecognised hats use the live portrait assembled from the puppet.

The painted mine and three Warrior ability tiles are finished raster assets in
assets/art. The SVG exporter leaves them in place. The mine wall, timbers and
floor share a single painting to keep the decoded texture budget small.
CaveBackground.tsx places the lantern light and foreground effects over it.
Keep the light positions aligned if replacing the painting.

Both raster illustrations used built-in ImageGen with the supplied combat
style screenshot as a visual reference. The icon strip was split into thirds,
trimmed at the seams and exported as three 384 px squares.

Mine prompt

Create a landscape 3:2 full bleed EMPTY mine cavern battle background for a side-view mobile RPG. Match the reference's hand inked vintage European comic album artwork exactly: bold irregular black contour drawing, angular flat cel shadows, lively pen hatching, weathered dry ink flecks, rich limited colors. Only the location behind the fighters. NO people, creatures, text, interface, frame, symbols or effects. Compose for a center cropped phone: centered small luminous blue winding mine tunnel vanishing into deep indigo slate, with receding crooked timber arches. Two amber hanging lanterns suspended from the main timber beam precisely at 29% and 71% across, 29% down. A little wooden ore cart off to the left behind the stage, at 24% across and 50% down. Subdued cool purple and navy rock walls extending to outer sides. Keep middle dark, clean and quiet behind future characters. Bottom 26% is an expansive flat horizontal ochre dirt fighting floor lit by warm light, sparse scattered small chips and two thin rusty rail lines running horizontally across very bottom edge. No large foreground objects, no ceiling of sky. Strong comic linework like the reference. The entire image is uninterrupted scenery.

Ability strip prompt

Create a wide 3:1 contact sheet of exactly THREE square fantasy game ability illustrations side by side, edge to edge, each exactly one third of the width, full bleed. Match the three ability icons at the bottom of the reference in thick black vintage comic ink with expressive black brush edges, distressed paper texture and flat bright colors. NO borders, labels, numbers, UI or text. Left square: shiny short broad nicked steel sword with brass crossguard pointing diagonally up right through scarlet speed slashes against dark red. Middle square: heroic improvised shield made from three vertical wooden planks with big iron nail heads and a painted white chicken emblem on it, golden sunburst rays behind against orange. Right square: bright swirling mint green gust of wind with three large glowing pale green healing plus signs and leaves against deep forest green. Center subjects with a little breathing room for cropping into landscape buttons. Only these three panels.
