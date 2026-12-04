"""ARISTORA look v2, set 3: premium clay-3D objects and rank medals.
Light from the top left: a gradient body, a soft blurred highlight, a rim light, a blurred contact shadow.
Each SVG is 120 x 120; rendered to PNG by rsvg-convert. Run: python3 make_objects.py svg && for f in svg/*.svg; do rsvg-convert -w 240 -h 240 "$f" -o "png/$(basename "$f" .svg).png"; done"""
import os
import sys

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

FILTERS = (
    '<filter id="b1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>'
    '<filter id="b2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>'
    '<filter id="b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>'
    '<filter id="b7" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7"/></filter>'
)


def lin(i, stops, x2="0", y2="1", x1="0", y1="0"):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def rad(i, stops, cx=".5", cy=".5", r=".5", fx=None, fy=None):
    f = f' fx="{fx}" fy="{fy}"' if fx else ""
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<radialGradient id="{i}" cx="{cx}" cy="{cy}" r="{r}"{f}>{s}</radialGradient>'


def shadow(cx=60, cy=108, rx=30, ry=6, o=0.3):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#2A1E78" opacity="{o}" filter="url(#b2)"/>'


def spark(x, y, s=6, c="#FFFFFF", o=1):
    return (f'<path d="M{x} {y - s} C{x + s * .18} {y - s * .18} {x + s * .18} {y - s * .18} {x + s} {y} '
            f'C{x + s * .18} {y + s * .18} {x + s * .18} {y + s * .18} {x} {y + s} '
            f'C{x - s * .18} {y + s * .18} {x - s * .18} {y + s * .18} {x - s} {y} '
            f'C{x - s * .18} {y - s * .18} {x - s * .18} {y - s * .18} {x} {y - s} Z" fill="{c}" opacity="{o}"/>')


def svg(defs, body):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">'
            f'<defs>{FILTERS}{defs}</defs>{body}</svg>')


METAL = [(0, "#D48600"), (.12, "#EFAA12"), (.3, "#FFD56A"), (.42, "#FFF1BE"), (.56, "#FFD14C"), (.82, "#EFA300"), (1, "#C67B00")]
GOLDV = [(0, "#FFE8A3"), (.55, "#FFC23D"), (1, "#DA8E00")]
OBJ = {}

# Trophy
OBJ["trophy"] = svg(
    lin("cup", METAL, x2="1", y2="0") + lin("gv", GOLDV) + lin("base", [(0, "#A090FF"), (.5, "#6C5CE7"), (1, "#4636B8")])
    + lin("shade", [(0, "#000"), (1, "#000")]) + lin("inner", [(0, "#B07400"), (1, "#E7A500")])
    + '<linearGradient id="cupsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#8A4F00" stop-opacity="0"/><stop offset="1" stop-color="#8A4F00" stop-opacity="0.35"/></linearGradient>',
    shadow(60, 108, 33, 6)
    + '<rect x="31" y="88" width="58" height="17" rx="7" fill="url(#base)"/>'
    + '<rect x="31" y="84.5" width="58" height="8" rx="4" fill="#BDB3FF"/>'
    + '<rect x="37" y="92" width="18" height="3" rx="1.5" fill="#fff" opacity="0.45"/>'
    + '<path d="M52 66 C54 75 54 80 49 87 H71 C66 80 66 75 68 66 Z" fill="url(#gv)"/>'
    + '<ellipse cx="60" cy="74" rx="9.5" ry="3.4" fill="#F5B100"/><ellipse cx="57" cy="73.2" rx="4" ry="1.1" fill="#FFF0B8" opacity="0.8"/>'
    + '<path d="M31 30 C13 30 11 54 35 57" fill="none" stroke="#C98200" stroke-width="8.5" stroke-linecap="round"/>'
    + '<path d="M31 30 C13 30 11 54 35 57" fill="none" stroke="url(#gv)" stroke-width="6.5" stroke-linecap="round"/>'
    + '<path d="M89 30 C107 30 109 54 85 57" fill="none" stroke="#C98200" stroke-width="8.5" stroke-linecap="round"/>'
    + '<path d="M89 30 C107 30 109 54 85 57" fill="none" stroke="url(#gv)" stroke-width="6.5" stroke-linecap="round"/>'
    + '<path d="M24 37 C20 44 22 50 28 53" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>'
    + '<path d="M28 22 H92 V36 C92 57 78 71 60 71 C42 71 28 57 28 36 Z" fill="url(#cup)"/>'
    + '<path d="M28 22 H92 V36 C92 57 78 71 60 71 C42 71 28 57 28 36 Z" fill="url(#cupsh)"/>'
    + '<ellipse cx="60" cy="22" rx="32" ry="7.5" fill="#FFE9A6"/>'
    + '<ellipse cx="60" cy="22.6" rx="27" ry="5" fill="url(#inner)"/>'
    + '<path d="M33 20.5 Q60 13.5 87 20.5" stroke="#fff" stroke-width="1.8" fill="none" opacity="0.7"/>'
    + '<ellipse cx="40" cy="43" rx="4.2" ry="12.5" fill="#fff" opacity="0.8" filter="url(#b2)" transform="rotate(10 40 43)"/>'
    + '<path transform="translate(0 1.6)" d="M60 37 L62.35 42.76 L68.56 43.22 L63.8 47.24 L65.29 53.28 L60 50 L54.71 53.28 L56.2 47.24 L51.44 43.22 L57.65 42.76 Z" fill="#B87500" opacity="0.55"/>'
    + '<path d="M60 37 L62.35 42.76 L68.56 43.22 L63.8 47.24 L65.29 53.28 L60 50 L54.71 53.28 L56.2 47.24 L51.44 43.22 L57.65 42.76 Z" fill="#FFF6D2"/>'
    + spark(100, 15, 6) + spark(17, 72, 4, "#FFE08A"))

# Crown
OBJ["crown"] = svg(
    lin("cr", [(0, "#FFF2C2"), (.35, "#FFD24A"), (.72, "#F2A600"), (1, "#D08300")], x2="1", y2="1")
    + lin("band", [(0, "#F9B800"), (1, "#C97F00")])
    + rad("ball", [(0, "#FFFBEA"), (.45, "#FFD24A"), (1, "#D98C00")], fx=".35", fy=".3")
    + rad("gv", [(0, "#EEE9FF"), (.4, "#9C8CFF"), (1, "#4636B8")], fx=".35", fy=".3")
    + rad("gp", [(0, "#FFE3F0"), (.45, "#FF7DB9"), (1, "#C42C70")], fx=".35", fy=".3")
    + rad("gb", [(0, "#E3F0FF"), (.45, "#4FA6FF"), (1, "#0F63BD")], fx=".35", fy=".3")
    + '<linearGradient id="crsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0.5" stop-color="#8A4F00" stop-opacity="0"/><stop offset="1" stop-color="#8A4F00" stop-opacity="0.3"/></linearGradient>',
    shadow(60, 104, 36, 6)
    + '<path d="M24 48 L41 64 L57 33 C58.5 30 61.5 30 63 33 L79 64 L96 48 C98 46 101 47.5 100.5 50.5 L93 86 C92.6 88.4 90.6 90 88 90 H32 C29.4 90 27.4 88.4 27 86 L19.5 50.5 C19 47.5 22 46 24 48 Z" fill="url(#cr)"/>'
    + '<path d="M24 48 L41 64 L57 33 C58.5 30 61.5 30 63 33 L79 64 L96 48 C98 46 101 47.5 100.5 50.5 L93 86 C92.6 88.4 90.6 90 88 90 H32 C29.4 90 27.4 88.4 27 86 L19.5 50.5 C19 47.5 22 46 24 48 Z" fill="url(#crsh)"/>'
    + '<path d="M41 64 L60 40 L79 64 Z" fill="#E59B00" opacity="0.28"/>'
    + '<rect x="26" y="73" width="68" height="17" rx="6" fill="url(#band)"/>'
    + '<rect x="29" y="73.5" width="62" height="2.6" rx="1.3" fill="#FFE59A"/>'
    + '<circle cx="22" cy="46" r="6.8" fill="url(#ball)"/><circle cx="60" cy="28.5" r="7.8" fill="url(#ball)"/><circle cx="98" cy="46" r="6.8" fill="url(#ball)"/>'
    + '<ellipse cx="60" cy="81.5" rx="7.5" ry="6" fill="url(#gv)"/><circle cx="57.5" cy="79.5" r="1.6" fill="#fff"/>'
    + '<circle cx="42" cy="81.5" r="4.6" fill="url(#gp)"/><circle cx="40.6" cy="80.2" r="1.1" fill="#fff"/>'
    + '<circle cx="78" cy="81.5" r="4.6" fill="url(#gb)"/><circle cx="76.6" cy="80.2" r="1.1" fill="#fff"/>'
    + '<path d="M30 56 L35.5 78" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity="0.7" filter="url(#b1)"/>'
    + '<path d="M56 41 L48.5 56" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity="0.6" filter="url(#b1)"/>'
    + spark(104, 22, 6) + spark(14, 26, 4, "#FFE08A"))

# Medals 1, 2, 3
MEDAL = {
    "medal1": ([(0, "#FFF6D2"), (.45, "#FFD24A"), (.85, "#F0A300"), (1, "#C98000")], "#E09400", "#7A4B00", "#7B6CF0", "#5444D6"),
    "medal2": ([(0, "#FFFFFF"), (.45, "#E2DCFF"), (.85, "#AFA6E8"), (1, "#857BCB")], "#9D95D6", "#3F348F", "#4FA6FF", "#1E7BE0"),
    "medal3": ([(0, "#FFF0F6"), (.45, "#FFB0D3"), (.85, "#F06AA6"), (1, "#C93D7E")], "#E05595", "#7D1F4D", "#8E7CFF", "#5A49D6"),
}
for name, (stops, ring, ink, rib1, rib2) in MEDAL.items():
    num = name[-1]
    OBJ[name] = svg(
        rad("d", stops, fx=".38", fy=".32") + rad("inner", [(0, "#FFFFFF"), (1, "#FFFFFF")]),
        shadow(60, 108, 22, 5, .25)
        + f'<path d="M45 66 L58 72 L50 106 L44.5 98 L37 103 Z" fill="{rib1}"/>'
        + f'<path d="M75 66 L62 72 L70 106 L75.5 98 L83 103 Z" fill="{rib2}"/>'
        + '<path d="M47 70 L52 72.5 L46 99" stroke="#fff" stroke-width="1.6" opacity="0.35" fill="none"/>'
        + '<circle cx="60" cy="50" r="31" fill="url(#d)"/>'
        + f'<circle cx="60" cy="50" r="23.5" fill="none" stroke="{ring}" stroke-width="2.6" opacity="0.75"/>'
        + f'<circle cx="60" cy="51.2" r="23.5" fill="none" stroke="#fff" stroke-width="1.2" opacity="0.6"/>'
        + f'<text x="60" y="64.5" text-anchor="middle" font-family="&apos;Baloo Thambi 2&apos;" font-weight="800" font-size="38" fill="#fff" opacity="0.65">{num}</text>'
        + f'<text x="60" y="63" text-anchor="middle" font-family="&apos;Baloo Thambi 2&apos;" font-weight="800" font-size="38" fill="{ink}">{num}</text>'
        + '<ellipse cx="46" cy="33" rx="9" ry="4.5" fill="#fff" opacity="0.75" filter="url(#b2)" transform="rotate(-30 46 33)"/>'
        + spark(93, 22, 5))

# Flame
OBJ["flame"] = svg(
    rad("f1", [(0, "#FFC44C"), (.45, "#FF8A2F"), (.82, "#F2541F"), (1, "#D63A1A")], cy=".72", r=".75")
    + rad("f2", [(0, "#FFE98C"), (1, "#FFB02E")], cy=".75", r=".7"),
    '<circle cx="60" cy="72" r="34" fill="#FF8A2F" opacity="0.28" filter="url(#b7)"/>'
    + shadow(60, 108, 24, 5, .22)
    + '<path d="M60 6 C68 24 94 36 94 68 C94 89 79 104 60 104 C41 104 26 89 26 68 C26 52 35 42 43 35 C44 48 50 55 57 56 C57 38 49 24 60 6 Z" fill="url(#f1)"/>'
    + '<path d="M60 40 C66 54 82 60 82 78 C82 92 72 100 60 100 C48 100 38 92 38 79 C38 70 43 64 48 60 C49 68 53 72 58 72 C58 60 54 52 60 40 Z" fill="url(#f2)"/>'
    + '<path d="M60 66 C63 74 72 77 72 86 C72 93 66 97 60 97 C54 97 48 93 48 86 C48 81 51 78 54 76 C55 80 57 82 59 82 C59 77 58 72 60 66 Z" fill="#FFF7D6"/>'
    + '<path d="M37 60 C33 71 36 84 45 93" stroke="#fff" stroke-width="4.2" stroke-linecap="round" fill="none" opacity="0.5" filter="url(#b1)"/>'
    + '<path d="M58 14 C62 22 70 28 76 34" stroke="#FFE08A" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.7"/>')

# Gem
OBJ["gem"] = svg(
    lin("t", [(0, "#FFF0F7"), (1, "#FFC1DC")]) + lin("pl", [(0, "#FF7DB9"), (1, "#E8458F")])
    + lin("pm", [(0, "#FFB0D3"), (1, "#FF6AAE")]) + lin("pr", [(0, "#E04589"), (1, "#B8286A")]),
    '<ellipse cx="60" cy="62" rx="38" ry="36" fill="#FF58A6" opacity="0.22" filter="url(#b7)"/>'
    + shadow(60, 108, 26, 5)
    + '<polygon points="44,22 76,22 69,40 51,40" fill="url(#t)"/>'
    + '<polygon points="28,40 44,22 51,40" fill="#FF9FCB"/>'
    + '<polygon points="76,22 92,40 69,40" fill="#FF5FA8"/>'
    + '<polygon points="28,40 51,40 60,100" fill="url(#pl)"/>'
    + '<polygon points="51,40 69,40 60,100" fill="url(#pm)"/>'
    + '<polygon points="69,40 92,40 60,100" fill="url(#pr)"/>'
    + '<path d="M28 40 H92 M51 40 L60 100 M69 40 L60 100 M44 22 L51 40 M76 22 L69 40" stroke="#fff" stroke-width="1" opacity="0.45"/>'
    + '<polygon points="47,25 58,25 53,37" fill="#fff" opacity="0.85"/>'
    + '<path d="M33 44 L50 82" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity="0.45" filter="url(#b1)"/>'
    + spark(92, 16, 7) + spark(24, 20, 4, "#FFE08A"))

# Chest
OBJ["chest"] = svg(
    lin("bd", [(0, "#8473F7"), (1, "#4636B8")]) + lin("ld", [(0, "#B8AEFF"), (.55, "#7B6CF0"), (1, "#5A49D6")])
    + lin("gold", METAL, x2="1", y2="0") + lin("lock", GOLDV)
    + '<clipPath id="cc"><path d="M20 100 V48 A22 22 0 0 1 42 26 H78 A22 22 0 0 1 100 48 V100 Z"/></clipPath>',
    shadow(60, 108, 38, 6)
    + '<rect x="20" y="56" width="80" height="46" rx="9" fill="url(#bd)"/>'
    + '<path d="M20 59 V48 A22 22 0 0 1 42 26 H78 A22 22 0 0 1 100 48 V59 Z" fill="url(#ld)"/>'
    + '<g clip-path="url(#cc)"><rect x="34" y="20" width="12" height="84" fill="url(#gold)"/><rect x="74" y="20" width="12" height="84" fill="url(#gold)"/></g>'
    + '<rect x="20" y="57" width="80" height="6" fill="#241B6B" opacity="0.4"/>'
    + '<rect x="22" y="94" width="76" height="6" rx="3" fill="#2F2380" opacity="0.35"/>'
    + '<circle cx="40" cy="68" r="2" fill="#FFE08A"/><circle cx="40" cy="88" r="2" fill="#FFE08A"/><circle cx="80" cy="68" r="2" fill="#FFE08A"/><circle cx="80" cy="88" r="2" fill="#FFE08A"/>'
    + '<rect x="50" y="50" width="20" height="23" rx="6" fill="url(#lock)" stroke="#C98200" stroke-width="1.6"/>'
    + '<circle cx="60" cy="59" r="3" fill="#6B4500"/><path d="M58.6 60 H61.4 L62 66 H58 Z" fill="#6B4500"/>'
    + '<path d="M29 45 A15 15 0 0 1 42 33" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.6" filter="url(#b1)"/>'
    + '<rect x="24" y="64" width="6" height="26" rx="3" fill="#fff" opacity="0.12"/>'
    + spark(102, 18, 6, "#FFE08A") + spark(16, 30, 4))

# Chat bubbles
OBJ["chat"] = svg(
    lin("w", [(0, "#FFFFFF"), (1, "#E4DEFF")]) + lin("v", [(0, "#B2A6FF"), (.55, "#7B6CF0"), (1, "#5444D6")], x2=".6", y2="1"),
    shadow(52, 108, 34, 5, .22)
    + '<path d="M52 24 H96 a15 15 0 0 1 15 15 V57 a15 15 0 0 1 -15 15 H92 l2.5 11 -13 -11 H52 a15 15 0 0 1 -15 -15 V39 a15 15 0 0 1 15 -15 Z" fill="#2A1E78" opacity="0.18" filter="url(#b2)" transform="translate(0 3)"/>'
    + '<path d="M52 24 H96 a15 15 0 0 1 15 15 V57 a15 15 0 0 1 -15 15 H92 l2.5 11 -13 -11 H52 a15 15 0 0 1 -15 -15 V39 a15 15 0 0 1 15 -15 Z" fill="url(#w)"/>'
    + '<rect x="54" y="38" width="42" height="5.5" rx="2.75" fill="#CFC6FF"/><rect x="54" y="50" width="26" height="5.5" rx="2.75" fill="#CFC6FF"/>'
    + '<path d="M20 48 H64 a15 15 0 0 1 15 15 V80 a15 15 0 0 1 -15 15 H40 l-13 11 2.5 -11 H20 a15 15 0 0 1 -15 -15 V63 a15 15 0 0 1 15 -15 Z" fill="#2A1E78" opacity="0.25" filter="url(#b2)" transform="translate(0 3)"/>'
    + '<path d="M20 48 H64 a15 15 0 0 1 15 15 V80 a15 15 0 0 1 -15 15 H40 l-13 11 2.5 -11 H20 a15 15 0 0 1 -15 -15 V63 a15 15 0 0 1 15 -15 Z" fill="url(#v)"/>'
    + '<circle cx="26" cy="72" r="5" fill="#fff"/><circle cx="42" cy="72" r="5" fill="#fff"/><circle cx="58" cy="72" r="5" fill="#fff"/>'
    + '<path d="M11 64 a11 11 0 0 1 9 -10" stroke="#fff" stroke-width="3.6" stroke-linecap="round" fill="none" opacity="0.7" filter="url(#b1)"/>'
    + '<path d="M66 92 a13 13 0 0 0 10 -8" stroke="#C9BFFF" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.8"/>')

# Question bubble
OBJ["question"] = svg(
    rad("q", [(0, "#FFF8DA"), (.35, "#FFD24A"), (.8, "#F2A400"), (1, "#D08500")], fx=".33", fy=".28"),
    shadow(56, 108, 30, 5.5)
    + '<path d="M36 82 L25 104 L56 90 Z" fill="#E09A00"/>'
    + '<circle cx="60" cy="52" r="39" fill="url(#q)"/>'
    + '<path d="M86 74 a36 36 0 0 1 -18 13" stroke="#FFE7A0" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.9"/>'
    + '<g transform="translate(0 2)" opacity="0.5"><path d="M47 42 a13 13 0 1 1 19 11.5 c-4 2.2 -6 4.6 -6 8.5" stroke="#B87500" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="60" cy="75" r="5.8" fill="#B87500"/></g>'
    + '<path d="M47 42 a13 13 0 1 1 19 11.5 c-4 2.2 -6 4.6 -6 8.5" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none"/>'
    + '<circle cx="60" cy="75" r="5.8" fill="#fff"/>'
    + '<ellipse cx="40" cy="31" rx="10" ry="5.5" fill="#fff" opacity="0.75" filter="url(#b2)" transform="rotate(-35 40 31)"/>'
    + spark(100, 16, 6))

# Bulb
OBJ["bulb"] = svg(
    rad("gl", [(0, "#FFFEF4"), (.35, "#FFEB94"), (.75, "#FFCB3D"), (1, "#F2A814")], cy=".42", fx=".42", fy=".34")
    + lin("met", [(0, "#DAD5F5"), (.5, "#9D97C9"), (1, "#6F6A9E")], x2="1", y2="0"),
    '<circle cx="60" cy="44" r="40" fill="#FFD25A" opacity="0.35" filter="url(#b7)"/>'
    + shadow(60, 108, 18, 4.5, .25)
    + '<path d="M60 10 a34 34 0 0 1 21 60.5 c-4 3.2 -6 7 -6 11.5 H45 c0 -4.5 -2 -8.3 -6 -11.5 a34 34 0 0 1 21 -60.5 Z" fill="url(#gl)"/>'
    + '<path d="M51 65 l4.5 -11 4.5 11 4.5 -11 4.5 11" stroke="#E57A00" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'
    + '<path d="M55 66 V82 M65 66 V82" stroke="#C9A35A" stroke-width="1.6"/>'
    + '<rect x="43" y="82" width="34" height="8" rx="4" fill="url(#met)"/>'
    + '<rect x="45" y="90" width="30" height="7.5" rx="3.75" fill="url(#met)"/>'
    + '<rect x="51" y="97.5" width="18" height="6.5" rx="3.25" fill="#4636B8"/>'
    + '<path d="M45 85 H75 M47 93 H73" stroke="#fff" stroke-width="1.2" opacity="0.55"/>'
    + '<path d="M38 33 a24 24 0 0 1 14 -14" stroke="#fff" stroke-width="5.5" stroke-linecap="round" fill="none" opacity="0.85" filter="url(#b1)"/>'
    + '<circle cx="40" cy="44" r="2.6" fill="#fff" opacity="0.8"/>'
    + '<path d="M16 26 l-7 -5 M104 26 l7 -5 M12 48 h-8 M108 48 h8" stroke="#FFC23D" stroke-width="4" stroke-linecap="round"/>')

# Megaphone
OBJ["megaphone"] = svg(
    lin("cone", [(0, "#FF9CC8"), (.5, "#FF6AAE"), (1, "#D93A82")], x2="0", y2="1")
    + lin("cs", [(0, "#FFFFFF"), (1, "#FFFFFF")])
    + rad("mouth", [(0, "#7D1F4D"), (.7, "#A6306A"), (1, "#C94A87")]) + lin("vio", [(0, "#9C8CFF"), (1, "#4636B8")]),
    shadow(60, 106, 36, 5.5)
    + '<path d="M42 66 L49 92 C49.5 94 51 95 53 95 H59 C61 95 62 93.5 61.5 91.5 L55 69 Z" fill="url(#vio)"/>'
    + '<rect x="13" y="45" width="21" height="26" rx="8" fill="url(#vio)"/>'
    + '<path d="M30 45 L82 20 V96 L30 71 Z" fill="url(#cone)"/>'
    + '<path d="M30 45 L82 20 V40 L30 56 Z" fill="#fff" opacity="0.22"/>'
    + '<ellipse cx="82" cy="58" rx="11" ry="38" fill="#FF8CC2"/>'
    + '<ellipse cx="83.5" cy="58" rx="6.5" ry="30" fill="url(#mouth)"/>'
    + '<path d="M36 49 L72 32" stroke="#fff" stroke-width="3.8" stroke-linecap="round" opacity="0.7" filter="url(#b1)"/>'
    + '<path d="M16 50 V64" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity="0.4"/>'
    + '<path d="M99 41 q8.5 17 0 34" stroke="#FFC23D" stroke-width="4.8" fill="none" stroke-linecap="round"/>'
    + '<path d="M107 33 q12.5 25 0 50" stroke="#FFC23D" stroke-width="4.8" fill="none" stroke-linecap="round" opacity="0.65"/>')

# Bell
OBJ["bell"] = svg(
    lin("bm", METAL, x2="1", y2="0") + lin("rim", [(0, "#F7B300"), (1, "#C97F00")])
    + rad("ball", [(0, "#FFF3C4"), (.5, "#F2A800"), (1, "#B87500")], fx=".35", fy=".3")
    + '<linearGradient id="bsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0.5" stop-color="#8A4F00" stop-opacity="0"/><stop offset="1" stop-color="#8A4F00" stop-opacity="0.3"/></linearGradient>',
    shadow(60, 108, 32, 5.5)
    + '<circle cx="60" cy="14" r="6" fill="none" stroke="#D99000" stroke-width="3.5"/>'
    + '<path d="M60 18 C41 18 29 33 29 51 V67 L21 79 H99 L91 67 V51 C91 33 79 18 60 18 Z" fill="url(#bm)"/>'
    + '<path d="M60 18 C41 18 29 33 29 51 V67 L21 79 H99 L91 67 V51 C91 33 79 18 60 18 Z" fill="url(#bsh)"/>'
    + '<rect x="16" y="77" width="88" height="11" rx="5.5" fill="url(#rim)"/>'
    + '<rect x="20" y="77.5" width="80" height="2.4" rx="1.2" fill="#FFE59A"/>'
    + '<circle cx="60" cy="96" r="9" fill="url(#ball)"/>'
    + '<ellipse cx="41" cy="45" rx="4.2" ry="13" fill="#fff" opacity="0.8" filter="url(#b2)" transform="rotate(12 41 45)"/>'
    + spark(103, 20, 6, "#FF8CC2") + spark(15, 30, 4))

# Alarm clock
OBJ["clock"] = svg(
    rad("cb", [(0, "#C2B8FF"), (.55, "#7B6CF0"), (1, "#4636B8")], fx=".35", fy=".3")
    + rad("face", [(0, "#FFFFFF"), (.8, "#FFFFFF"), (1, "#E4DEFF")])
    + rad("gb", [(0, "#FFF6CF"), (.5, "#FFC23D"), (1, "#D98C00")], fx=".35", fy=".3"),
    shadow(60, 108, 30, 5)
    + '<path d="M38 92 L31 103 M82 92 L89 103" stroke="#4636B8" stroke-width="6" stroke-linecap="round"/>'
    + '<circle cx="29" cy="25" r="11" fill="url(#gb)"/><circle cx="91" cy="25" r="11" fill="url(#gb)"/>'
    + '<circle cx="60" cy="59" r="40" fill="url(#cb)"/>'
    + '<circle cx="60" cy="59" r="31" fill="url(#face)"/>'
    + '<rect x="58" y="32" width="4" height="7" rx="2" fill="#CFC6FF"/><rect x="58" y="79" width="4" height="7" rx="2" fill="#CFC6FF"/>'
    + '<rect x="33" y="57" width="7" height="4" rx="2" fill="#CFC6FF"/><rect x="80" y="57" width="7" height="4" rx="2" fill="#CFC6FF"/>'
    + '<path d="M60 59 V40" stroke="#2F2380" stroke-width="5" stroke-linecap="round"/>'
    + '<path d="M60 59 L74 67" stroke="#FF58A6" stroke-width="5" stroke-linecap="round"/>'
    + '<circle cx="60" cy="59" r="4.5" fill="#2F2380"/>'
    + '<path d="M29 47 a33 33 0 0 1 13 -17" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none" opacity="0.6" filter="url(#b1)"/>'
    + '<circle cx="25" cy="21" r="3" fill="#fff" opacity="0.8"/><circle cx="87" cy="21" r="3" fill="#fff" opacity="0.8"/>')

# Books
def book(y, grad, light, rot, cx, w=92, x=14):
    pages_x = x + w - 40
    return (f'<g transform="rotate({rot} {cx} {y + 11})">'
            f'<rect x="{x}" y="{y + 3}" width="{w}" height="22" rx="7" fill="#2A1E78" opacity="0.18" filter="url(#b1)"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="22" rx="7" fill="url(#{grad})"/>'
            f'<rect x="{pages_x}" y="{y + 4}" width="36" height="14" rx="3.5" fill="url(#pg)"/>'
            f'<path d="M{pages_x + 3} {y + 8.5} H{pages_x + 34} M{pages_x + 3} {y + 13} H{pages_x + 34}" stroke="#E2D5BA" stroke-width="1"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="5.5" rx="2.75" fill="{light}" opacity="0.9"/>'
            f'<path d="M{x + 12} {y + 4} V{y + 19} M{x + 18} {y + 4} V{y + 19}" stroke="#fff" stroke-width="2" opacity="0.35"/>'
            f'<rect x="{x + 26}" y="{y + 8}" width="{w - 74}" height="6" rx="3" fill="#fff" opacity="0.3"/>'
            '</g>')


OBJ["books"] = svg(
    lin("bk1", [(0, "#8E7CFF"), (1, "#4E3FC8")]) + lin("bk2", [(0, "#FF8CC2"), (1, "#D93A82")])
    + lin("bk3", [(0, "#6BB6FF"), (1, "#1769C9")]) + lin("pg", [(0, "#FFFDF6"), (1, "#F1E7D2")])
    + lin("pen", [(0, "#FFE08A"), (1, "#F2A800")]),
    shadow(60, 106, 44, 6)
    + book(78, "bk1", "#B3A8FF", 0, 60)
    + book(55, "bk2", "#FFB8D8", -5, 60, 86, 18)
    + book(32, "bk3", "#A6D4FF", 4, 60, 82, 20)
    + '<g transform="rotate(-16 66 20)"><rect x="40" y="16" width="49" height="10" rx="3" fill="url(#pen)"/>'
    + '<rect x="40" y="16" width="49" height="3" rx="1.5" fill="#FFF0B8"/>'
    + '<path d="M89 16 L100.5 21 L89 26 Z" fill="#F6D7B0"/><path d="M96.5 19.3 L100.5 21 L96.5 22.7 Z" fill="#2F2380"/>'
    + '<rect x="34.5" y="16" width="8" height="10" rx="3" fill="#FF58A6"/></g>'
    + spark(106, 10, 5, "#FFE08A"))

for name, text in OBJ.items():
    with open(os.path.join(OUT, f"{name}.svg"), "w", encoding="utf-8") as f:
        f.write(text)
print(len(OBJ), "objects:", ", ".join(OBJ))
