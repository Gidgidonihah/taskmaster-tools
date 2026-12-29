# Material

The look and the sounds of a show. The app runs without this folder: the
scoreboard is then plain and silent. Another folder can take its place with
the `MATERIAL_DIR` setting.

## `theme/`

The scoreboard takes the show's look when `theme/frame.png` exists. It then
uses these files, and a missing one is left out:

- `background.jpg` : the photo behind the players
- `frame.png` : the frame around each picture, 205 by 250 pixels or the same
  shape, with a transparent middle
- `seal.png` : what a total is written on, in white
- `fonts/veteran_typewriter-webfont.woff2` and `.woff` : the font
- `favicon/apple-touch-icon.png` : the icon on an iPad's home screen

## `sounds/`

Every `.mp3` , `.m4a` , `.ogg` and `.wav` file here is a button on the host's
Score screen, named after the file: `air-horn.mp3` is "air horn". A game's own
sounds (for saved scores, the end of the game, and the end of a countdown) are
chosen from the same files.
