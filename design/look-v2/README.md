# ARISTORA look v2: the 3D objects

The founder's new look (4 Dec 2026), drawn from his four inspiration pictures and made our own: a soft sky
gradient, chunky 3D buttons and nodes, thick clay cards, these objects, the owl inside the cards, no green.

All screens (Learn as Home, Race with the podium, the Us hub: For you, Thread, Chats, Grade 8, ARISTORA, the
first visit) are on page 2 of the design canvas: https://claude.ai/artifact/JMhpRCLkH5Y84Mxkd5Dgkh

- `make_objects.py` draws every object as SVG (120 x 120, light from the top left: a gradient body, a soft
  blurred highlight, a rim light, a blurred contact shadow). Change an object there, never by hand in `svg/`.
- `svg/`: the drawings. `png/`: 240 x 240 renders (`rsvg-convert`, which keeps the blur filters; the medal
  numbers need the Baloo Thambi 2 font installed). `png/owl-purple.png` is the splash owl in the family app's
  light purple, for light backgrounds (the white owl vanishes on them).
- The app takes PNGs (or WebP) into `mobile/assets/` when a screen that uses them is built: a Skia canvas per
  icon costs a GPU surface (aristora-android-app §8).

Objects: trophy, crown, medal1, medal2, medal3, flame, gem, chest, chat, question, bulb, megaphone, bell,
clock, books.
