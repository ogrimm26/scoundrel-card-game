"""The five dungeon scenes of Scoundrel, painted at 480x270 (wide) or 240x480 (tall) in the locked palette.

Each room has a file of its own and a function that builds it, paints it and lights it. It gives (paint, stage, flames, marks):
  paint    masonry.Paint: paint.picture() is the unlit picture, kit.light_map(paint) the light on it
  stage    stage.Stage: the room as solid things
  flames   [{kind, x, y, by}]: the animated flames that are drawn on top in the game; by is whose light it is in the light map
  marks    where things are in the picture, for what moves on top of it (life.py)

On an upright phone the cards and the dock cover rows 77 to 198, 213 to 334 and everything under 339 of the tall picture. What the player
sees is the top, a strip fifteen rows high, a few pixels at either side and a gap in the middle: each room is composed for that.
"""
from kit import SPRITES  # noqa: F401
from room_crypt import crypt_gate
from room_ossuary import ossuary
from room_drowned import drowned
from room_chapel import chapel
from room_throne import throne

SCENES = [
    ("crypt_gate", "The Crypt Gate", crypt_gate),
    ("ossuary", "The Ossuary", ossuary),
    ("drowned", "The Drowned Catacombs", drowned),
    ("chapel", "The Bone Chapel", chapel),
    ("throne", "The Tyrant's Throne", throne),
]
