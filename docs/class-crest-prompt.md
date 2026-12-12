# Codex prompt: class crests for character creation

Paint four class crests for the Class tab of character creation in Slightly Heroic. They replace the hero portraits on the class cards, because the stage already shows the hero in the class's gear. Match the existing character and UI art: thick dark-brown outlines, flat cel shading with one highlight, warm saturated colours, slightly wonky and comedic. Do not paint any text.

Each crest is a badge-like emblem that sits inside the dark-teal well of `cc_portrait` (the frame is drawn on top). Keep the important shapes inside the middle 80%, and leave the background transparent.

| File | Idea |
| --- | --- |
| `class_warrior.png` | A dented saucepan helmet crossed with a chipped sword, with a rubber chicken peeking over the top. |
| `class_rogue.png` | Two kitchen knives crossed behind a slightly-too-obvious black eye mask, with a stolen spoon. |
| `class_ranger.png` | The Bent Bow, very visibly bent, with one arrow nocked backwards and a leaf stuck to it. |
| `class_wizard.png` | A floppy pointed hat with a lopsided star, over a wand that is sparking a little smoke puff. |

## Export

- 192 × 192 px PNG (64 × 64 pt at 3x), RGBA, transparent background, no padding baked into a frame.
- Put them in `apps/mobile/assets/ui/` and register them in `apps/mobile/src/combat/art/ui.ts` as `class_warrior`, `class_rogue`, `class_ranger` and `class_wizard`.
- In `apps/mobile/src/character/CharacterCreation.tsx`, point `CLASS_CREST` at the new `ui.class_*` keys. It uses ability icons as placeholders until then.
- Add a contact sheet of all four on the teal well inside `cc_portrait` and `cc_portrait_on` to `docs/character-art-review/`.
