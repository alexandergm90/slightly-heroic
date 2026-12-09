Combat interface artwork

Run npm run export-ui from apps/mobile. Commit assets/ui/*.png and
src/combat/art/ui.ts with these sources and scripts/export-ui.mjs.

The exporter draws the ink contours, bevels, icons and cutouts in SVG,
using the four painted surfaces in materials.webp. Edit its paint calls
to change the silhouettes or slice insets. Dimensions are in points.
It writes triple-resolution PNGs and a matching manifest for NineSlice.
Portraits are separate 192 px squares cropped from portraits.webp.
The exporter checks the 3 MiB limit across the entire UI PNG directory.

Both source sheets were made with built-in ImageGen using the supplied
King Grubbert combat mockup as the style reference. Re-exporting the
checked-in sheets works offline. The original prompts follow.

Portraits

Create a SQUARE painted character portrait atlas, exactly 3 columns by 3 rows, nine equally sized square tiles touching edge to edge, no gutters, no borders, no lettering or UI. Each is a single close head and shoulders bust with a bold silhouette on plain very dark brown. All must read inside a circular crop centred in each square. Match the reference mobile RPG portrait art EXACTLY: humorous vintage European adventure comic book ink, thick expressive irregular black outlines, crisp angular cel shadows, sumptuous warm golden rim highlights, sparse pen hatching, old printed paper flecks, highly readable graphic expressions. Large faces fill their tiles. Keep eyes and noses near the middle. 
TOP ROW: three versions of the SAME human hero, Sir Placeholder, facing RIGHT in heroic three-quarter profile. Cocky hopeful smile, large projecting round nose, big square chin, orange hair and curled ginger moustache, red scarf, turquoise tunic. First wears a beaten silver cooking pot as a helmet with handle sticking out backwards like the reference hero. Second wears a steel domed guard helmet with short red plume and gold badge instead. Third wears a yellow gold pointed crown with a blue diamond gem instead. Keep him human in all three.
MIDDLE ROW: three distinct lime-green goblins facing LEFT, very long pointed ears, long noses, funny expressions, one crooked tooth. First is the smug King Grubbert exactly as in the reference top right portrait, tilted gold crown with blue diamond gem, purple robe white spotted ermine collar and red clasp. Second is a common bald grinning goblin with a red office necktie. Third an alert sneaky archer in a forest green hood with a quiver behind his shoulder.
BOTTOM ROW: three more different green goblins facing LEFT. First a very broad, muscular bald brutish goblin with a heavy brow, jutting jaw and tusks, brown leather straps. Second a smaller excited young intern goblin with big eager eyes and blue lanyard, clutching a coffee mug below chin. Third a surly guard goblin in a dented upside-down grey tin bucket helmet and metal breastplate.
Only this exact evenly divided 3x3 character sheet. No frames, no circles, no text.

Materials

Create a square 2 by 2 sheet of FOUR empty surface material swatches for the medieval comic RPG interface in the reference. Edge to edge quadrants without frames, objects, seams, labels, symbols, text, bevels or lighting gradients. Each quadrant is a close-up flat, evenly lit tile of the substrate, no perspective. Vintage European ink comic, dry brush speckling, subtle worn paper grain, irregular dark ink scuffs, flat cel colors, graphic not photoreal. Top left dark saturated petrol teal painted leather matching the header, faint mottled ink patina. Top right warm pale cream parchment matching the speech bubble with subtle aging and flecks. Bottom left warm chestnut brown plank wood, horizontal long hand inked dark grain streaks and knotholes, copper highlights like the bottom bar. Bottom right glowing golden yellow metal with scattered fine little angular orange scuffs and warm highlights. The textures should be subtle enough for legible text to be added later. Fill canvas with these four equal sized pure material samples only.
