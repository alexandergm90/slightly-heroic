Class artwork

From the repository root, run node apps/mobile/scripts/export-icons.mjs.
The nine ability paintings live in classes.webp, ordered by class and ability.
The exporter cuts inside the painted edges and writes 384 px PNGs. It also
renders the six status SVGs at 96 px and the two optional transparent effects.
The original Warrior PNGs remain independent.

Run node apps/mobile/scripts/export-ui.mjs for the 192 px portraits. The
three new busts come from ../ui/classes.webp in Rogue, Wizard, Ranger order.
Both sheets were painted with built-in ImageGen. The first used the three
Warrior icons as references. The second used hero, hero_leather and hero_royal.

Run node apps/mobile/scripts/export-art.mjs for equipment and the chicken.
The two chicken poses share the same origin. Chicken.tsx currently draws body.
The optional flap pose can replace body during a peck. The right-facing
fireball (192 x 96, face near 152,48) and upward frost shard (64 x 128)
are standalone images in assets/art/fx for future use by the effects renderer.

Ability sheet prompt

Create a SQUARE 3 by 3 contact sheet of NINE distinct square full-bleed illustrated fantasy RPG action cards. Exact thirds, no gaps, no frames, no words, no UI. Match the three supplied standalone icons' illustration style exactly. Large readable close-ups, thick irregular near-black ink silhouettes, angular hard cel shadows, lively short hatch scratches, painted gouache flecks on old printed paper, warm lantern rim highlights, deep dark corners and explosive brush strokes. Humorous vintage European adventure comic. Simple compositions, each fills the square with one giant unmistakable action. Strong contrast and depth at tiny sizes.
Top left: two chunky short nicked silver daggers with brown leather grips CROSS in a dramatic X, clenched gloved hands entering from lower corners, brilliant spark at crossing against crimson speed slashes.
Top middle: a big open tan hand lower left flings a spray of golden sand into the squinting eyes of a large funny green pointy-eared long-nosed goblin on right, ochre burst.
Top right: big wooden club swings through a translucent turquoise ghost silhouette while the real ginger moustached human rogue in burgundy tied bandana ducks sideways to the right, startled grin, fast teal afterimage streaks.
Middle left: a huge wildly enthusiastic living orange fireball with a manic grinning face made of flame streaks, trailing ragged flames down left from a casting hand, vermilion and gold.
Middle middle: dramatic low foreshortened view of a circular wave of giant jagged blue-white ice crystals bursting up through dark cracked cave floor around a central flash, wizard's casting hand at lower left, deep cobalt shadows.
Middle right: glowing transparent purple spherical barrier with a few bright geometric magical marks around its edge, sparks bouncing off, protecting a worried ginger moustached wizard with bent violet star hat raising his palms inside it. Purple and magenta.
Bottom left: one enormous speeding arrow diagonally punches through TWO overlapping round wooden bucklers in perspective with splinters flying, arrowhead bursting out toward upper right. Orange and copper.
Bottom middle: dynamic volley of five large foreshortened arrows with red feather fletching raining diagonally down right on curved golden trails, one giant arrow in front, receding into deep petrol blue sky, distant rocky ridge.
Bottom right: furious WHITE hen charging right in close-up, red comb, angry black brows, open yellow beak, wings flapping, orange legs running, white feathers flying against scarlet and golden speed streaks.
Each painting clearly separate, edge to edge, identical square sizes, no borders or labels.

Portrait sheet prompt

Make a wide 3:1 horizontal strip of exactly three equal square RPG portraits edge to edge. Use the three references for EXACT character and art continuity. Each square contains the same ginger moustached human hero from the reference, same prominent projecting nose, square chin, cocky grin showing clenched white teeth, stern thick brow, adult face in three-quarter profile facing RIGHT, same framing and scale. Preserve bold irregular black contour drawing, orange hair, chunky cel shadows, vintage European comic ink hatching, warm golden lantern edge light, very dark brown plain backdrop. Each head fills a square and reads inside the centred circular crop. No text, no borders, no separators. Change only costumes. Left: rogue in deep crimson tied cloth bandana with two flying tails behind him, burgundy scarf and dark leather. Middle: wizard with a comically bent purple pointy hat, golden stars sewn on it and a brown band with a gold buckle, high violet robe collar trimmed gold. Right: forest ranger in olive green hood with ochre trim framing his ginger hair and a small russet feather pinned to the side, green mantle. Three distinct hats. No helmets. No crowns.
