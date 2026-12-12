# Codex prompt: character creation polish art

Small art pieces for the character creation polish pass in Slightly Heroic. Match the existing character and UI art: thick dark-brown outlines, flat cel shading with one highlight, warm saturated colours, slightly wonky and comedic. Paint no text unless an item below asks for it.

## 1. Rating icons (Class tab)

These go beside the Damage, Durability and Control meters. Each is 54 × 54 px (18 pt at 3x), RGBA with a transparent background. They must read at 18 pt.

| File | Idea |
| --- | --- |
| `icon_damage.png` | A chipped sword with a little impact spark. |
| `icon_durability.png` | A dented round shield, or the saucepan helmet. |
| `icon_control.png` | A small swirl of dizzy stars. |

Put them in `apps/mobile/assets/ui/` and register them in `apps/mobile/src/combat/art/ui.ts`. In `apps/mobile/src/character/CharacterCreation.tsx`, point `RATING_ICON` at them; it uses ability icons as placeholders until then.

## 2. Approved stamp (Begin adventure)

When the player presses Begin adventure, a registration form slaps onto the screen and the clerk stamps it. The form and the stamp are currently drawn with plain views.

| File | Size | Notes |
| --- | --- | --- |
| `cc_form.png` | 780 × 480 px (260 × 160 pt) | A crumpled parchment registration form. Leave a blank middle band for the hero's name and title, which the code draws. Add a faint Guild seal at the top, ruled lines, and a coffee ring. |
| `cc_stamp_approved.png` | 480 × 210 px (160 × 70 pt) | A red rubber-stamp impression reading APPROVED, with "Against our better judgment" in small letters underneath. Make the ink uneven and slightly smudged, on a transparent background. |

Put them in `apps/mobile/assets/ui/` and register them in `ui.ts`. Replace the `form` and `stamp` views in `ApprovedStamp` with the images, keeping its animation (form drops in, stamp slams down from 2.4x scale).

## 3. Clerk idle business

The clerk currently fakes writing by tilting his head down and fakes impatience with eye rolls. Add layers on the same 780 × 900 px canvas and shared origin as the existing `clerk_*` layers in `apps/mobile/assets/art/guild/`:

| File | Idea |
| --- | --- |
| `clerk_eyes_down.png` | Eyes looking down at the desk, for writing. |
| `clerk_eyes_up.png` | Eyes glancing up over his spectacles, impatient. |
| `clerk_arm_write_a.png`, `clerk_arm_write_b.png` | His writing arm holding a quill, in two positions, drawn between the body and the desk. Alternating them looks like scribbling. |
| `clerk_stamp_arm.png` | His arm raised with a rubber stamp, for the Begin adventure moment. |

In `CharacterCreation.tsx`, the `Clerk` component's `business` state ('write' or 'impatient') picks the eyes. Swap in these layers there, and add the stamp arm when the approved stamp lands.

## Review

Add a contact sheet of everything above to `docs/character-art-review/` and list the new keys in `ui-handoff.md`.
