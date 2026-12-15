#!/usr/bin/env python3
"""Generates the local product illustrations in public/images/products/ (no network, no stock photos).

Run from the frontend folder:  python3 scripts/generate_product_art.py
Each catalogue item (1..120, see src/utils/productImages.ts) gets a unique <id>.svg: a flat gold-and-ivory
illustration of the kind of object it is (coat, handbag, ring, lamp ...) in one of several colourways.
"""
import re, os, hashlib, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'images', 'products')
os.makedirs(OUT, exist_ok=True)

BGS = [('#F5ECDD', '#E9D9BF'), ('#EFE8DD', '#DDD2C2'), ('#F3E6DF', '#E4CEC3'), ('#EAEEE8', '#D6DDD1'),
       ('#EDE6F0', '#DAD0E2'), ('#E6EDF2', '#CDD9E2'), ('#F4E9D2', '#E7D3A9'), ('#34302A', '#1B1814')]
COLORS = {  # main, dark, light
    'camel': ('#B98A5B', '#8A5F36', '#DDBB92'), 'black': ('#38312D', '#14110F', '#5A504A'),
    'burgundy': ('#85323F', '#5A1F29', '#B05A67'), 'navy': ('#34486A', '#1E2C44', '#6483A8'),
    'olive': ('#767541', '#4F4E28', '#A2A26A'), 'cream': ('#EADFC8', '#CDBB98', '#F9F2E3'),
    'taupe': ('#A08F7E', '#76675B', '#C6B8A9'), 'emerald': ('#2F6E58', '#1D4B3B', '#5C9C84'),
    'blush': ('#D9A9A0', '#B27D74', '#EFCBC3'), 'slate': ('#5E6B77', '#3C4650', '#8D9BA7'),
}
GOLD = ('#E3BE6C', '#A8802E', '#F6DC9E')


def defs(bg, col, uid):
    b1, b2 = bg; m, d, l = col; g1, g2, g3 = GOLD
    return f'''<defs>
<linearGradient id="bg{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{b1}"/><stop offset="1" stop-color="{b2}"/></linearGradient>
<linearGradient id="m{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{l}"/><stop offset=".55" stop-color="{m}"/><stop offset="1" stop-color="{d}"/></linearGradient>
<linearGradient id="d{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{m}"/><stop offset="1" stop-color="{d}"/></linearGradient>
<linearGradient id="g{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{g3}"/><stop offset=".5" stop-color="{g1}"/><stop offset="1" stop-color="{g2}"/></linearGradient>
<radialGradient id="glow{uid}" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>'''

# --- object templates -------------------------------------------------------------------------
# P=fill main gradient, D=darker, G=gold, S=stroke dark.  Each returns SVG markup in a 600x600 box.
def coat(u):
    return f'''<path d="M232,108 L368,108 L398,150 L424,486 L176,486 L202,150Z" fill="url(#m{u})"/>
<path d="M202,150 L146,180 L118,430 L162,436 L192,270Z" fill="url(#d{u})"/><path d="M398,150 L454,180 L482,430 L438,436 L408,270Z" fill="url(#d{u})"/>
<path d="M300,300 L248,108 L300,206 L352,108Z" fill="url(#d{u})"/><rect x="176" y="316" width="248" height="22" fill="url(#g{u})" opacity=".9"/>
<circle cx="300" cy="327" r="13" fill="url(#g{u})"/><circle cx="300" cy="392" r="7" fill="url(#g{u})"/><circle cx="300" cy="438" r="7" fill="url(#g{u})"/>'''
def dress(u):
    return f'''<path d="M258,104 L276,104 L300,142 L324,104 L342,104 L356,252 L244,252Z" fill="url(#m{u})"/>
<path d="M244,252 L356,252 C392,350 436,440 462,508 L138,508 C164,440 208,350 244,252Z" fill="url(#m{u})"/>
<path d="M244,252 L356,252 L352,274 L248,274Z" fill="url(#g{u})"/><path d="M300,274 C292,380 262,450 214,508 M300,274 C308,380 338,450 386,508" stroke="#00000022" stroke-width="3" fill="none"/>'''
def sweater(u):
    return f'''<path d="M214,150 L386,150 L404,440 L196,440Z" fill="url(#m{u})"/>
<path d="M214,150 L120,336 L160,360 L226,236Z" fill="url(#d{u})"/><path d="M386,150 L480,336 L440,360 L374,236Z" fill="url(#d{u})"/>
<ellipse cx="300" cy="150" rx="52" ry="20" fill="url(#d{u})"/><rect x="196" y="412" width="208" height="34" rx="6" fill="url(#d{u})"/>
<path d="M232,180 L232,412 M268,170 L268,412 M300,170 L300,412 M332,170 L332,412 M368,180 L368,412" stroke="#00000014" stroke-width="3"/>'''
def trousers(u):
    return f'''<path d="M216,106 L384,106 L404,500 L318,500 L300,262 L282,500 L196,500Z" fill="url(#m{u})"/><rect x="216" y="106" width="168" height="30" fill="url(#d{u})"/>
<rect x="288" y="106" width="24" height="30" fill="url(#g{u})"/><path d="M252,160 L240,500 M348,160 L360,500" stroke="#00000020" stroke-width="3"/>'''
def heel(u):
    return f'''<path d="M118,392 C168,346 238,330 296,356 L424,418 C482,446 484,470 436,472 L168,472 C128,466 96,430 118,392Z" fill="url(#m{u})"/>
<path d="M118,392 C150,400 176,420 196,472 L130,472 C108,440 104,410 118,392Z" fill="url(#d{u})"/><path d="M122,472 L440,472 L440,484 L122,484Z" fill="url(#g{u})"/>
<path d="M470,468 L520,470 L508,512 L486,512Z" fill="url(#d{u})"/>'''
def oxford(u):
    return f'''<path d="M108,400 C130,344 210,332 276,350 L330,364 C380,370 430,388 468,420 C498,446 488,476 450,478 L142,478 C102,474 90,430 108,400Z" fill="url(#m{u})"/>
<rect x="104" y="470" width="388" height="22" rx="8" fill="url(#d{u})"/><path d="M286,356 L350,392 M258,362 L316,402 M232,368 L282,410" stroke="url(#g{u})" stroke-width="7" stroke-linecap="round"/>
<path d="M128,420 C150,400 186,394 222,402" stroke="#ffffff55" stroke-width="5" fill="none" stroke-linecap="round"/>'''
def sneaker(u):
    return f'''<path d="M96,420 C130,360 200,352 262,380 L330,408 C390,414 460,428 496,452 C512,470 500,482 478,482 L124,482 C92,478 80,444 96,420Z" fill="url(#m{u})"/>
<path d="M96,468 L500,468 L500,492 L100,492Z" fill="#F7F1E5"/><path d="M262,380 L330,408 L296,424 L240,398Z" fill="url(#g{u})"/><path d="M120,438 C190,420 330,430 470,458" stroke="#ffffff66" stroke-width="5" fill="none"/>'''
def boot(u):
    return f'''<path d="M196,108 L350,108 L354,330 C420,350 484,386 496,438 C502,468 488,486 460,486 L170,486 C150,486 140,468 144,446Z" fill="url(#m{u})"/>
<path d="M144,446 L496,446 L496,488 L148,488Z" fill="url(#d{u})"/><rect x="196" y="108" width="158" height="30" fill="url(#d{u})"/><path d="M214,180 L338,180 M214,230 L338,230" stroke="url(#g{u})" stroke-width="6" stroke-linecap="round"/>'''
def tote(u):
    return f'''<path d="M214,200 C214,88 386,88 386,200" stroke="url(#d{u})" stroke-width="14" fill="none" stroke-linecap="round"/>
<path d="M150,200 L450,200 L488,486 L112,486Z" fill="url(#m{u})"/><path d="M150,200 L450,200 L456,244 L144,244Z" fill="url(#d{u})"/>
<rect x="276" y="248" width="48" height="40" rx="6" fill="url(#g{u})"/><path d="M150,200 L112,486 M450,200 L488,486" stroke="#00000018" stroke-width="3"/>'''
def crossbody(u):
    return f'''<path d="M170,210 C190,70 410,70 430,210" stroke="url(#d{u})" stroke-width="16" fill="none" stroke-linecap="round"/>
<rect x="136" y="210" width="328" height="230" rx="34" fill="url(#m{u})"/><path d="M136,262 C136,238 156,226 178,226 L422,226 C444,226 464,238 464,262 L300,336 Z" fill="url(#d{u})"/>
<circle cx="300" cy="332" r="20" fill="url(#g{u})"/><circle cx="300" cy="332" r="8" fill="url(#d{u})"/>'''
def clutch(u):
    return f'''<rect x="110" y="230" width="380" height="210" rx="30" fill="url(#m{u})"/><path d="M110,262 C110,244 126,234 146,234 L454,234 C474,234 490,244 490,262 L300,350Z" fill="url(#d{u})"/>
<circle cx="300" cy="338" r="22" fill="url(#g{u})"/><path d="M130,420 L470,420" stroke="url(#g{u})" stroke-width="5" stroke-dasharray="2 12" stroke-linecap="round"/>'''
def suitcase(u):
    return f'''<path d="M246,150 L246,110 C246,96 256,88 270,88 L330,88 C344,88 354,96 354,110 L354,150" stroke="url(#d{u})" stroke-width="12" fill="none"/>
<rect x="170" y="150" width="260" height="330" rx="26" fill="url(#m{u})"/><path d="M214,160 L214,470 M258,160 L258,470 M300,160 L300,470 M342,160 L342,470 M386,160 L386,470" stroke="#00000020" stroke-width="5"/>
<rect x="276" y="300" width="48" height="26" rx="6" fill="url(#g{u})"/><circle cx="214" cy="500" r="14" fill="url(#d{u})"/><circle cx="386" cy="500" r="14" fill="url(#d{u})"/>'''
def watch(u):
    return f'''<path d="M246,70 L354,70 L366,196 L234,196Z" fill="url(#d{u})"/><path d="M234,404 L366,404 L354,530 L246,530Z" fill="url(#d{u})"/>
<circle cx="300" cy="300" r="120" fill="url(#g{u})"/><circle cx="300" cy="300" r="98" fill="#FBF5E8"/><circle cx="300" cy="300" r="98" fill="none" stroke="#00000022" stroke-width="3"/>
<path d="M300,300 L300,232 M300,300 L352,320" stroke="#2A2420" stroke-width="7" stroke-linecap="round"/><circle cx="300" cy="300" r="9" fill="url(#g{u})"/>
<path d="M300,212 L300,226 M388,300 L374,300 M300,388 L300,374 M212,300 L226,300" stroke="#2A2420" stroke-width="5" stroke-linecap="round"/><rect x="418" y="288" width="22" height="24" rx="5" fill="url(#g{u})"/>'''
def ring(u):
    return f'''<ellipse cx="300" cy="380" rx="118" ry="112" fill="none" stroke="url(#g{u})" stroke-width="34"/><ellipse cx="300" cy="380" rx="118" ry="112" fill="none" stroke="#ffffff55" stroke-width="3"/>
<path d="M300,156 L352,214 L300,290 L248,214Z" fill="#F6FBFF"/><path d="M300,156 L352,214 L248,214Z" fill="#DDEBF5"/><path d="M248,214 L300,290 L300,214Z" fill="#C5D8E8"/><path d="M300,214 L300,290 L352,214Z" fill="#EAF3FA"/>'''
def necklace(u):
    return f'''<path d="M126,120 C150,420 450,420 474,120" stroke="url(#g{u})" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="1 10"/>
<path d="M126,120 C150,420 450,420 474,120" stroke="url(#g{u})" stroke-width="3" fill="none"/><circle cx="300" cy="402" r="34" fill="#FBF6EA"/><circle cx="300" cy="402" r="34" fill="none" stroke="url(#g{u})" stroke-width="6"/>
<circle cx="288" cy="392" r="10" fill="#ffffff99"/>'''
def earrings(u):
    one = lambda x: f'''<path d="M{x},120 L{x},196" stroke="url(#g{u})" stroke-width="6"/><circle cx="{x}" cy="108" r="14" fill="url(#g{u})"/>
<path d="M{x},196 L{x+44},262 L{x},352 L{x-44},262Z" fill="url(#m{u})"/><path d="M{x},196 L{x+44},262 L{x-44},262Z" fill="#ffffff44"/><circle cx="{x}" cy="378" r="26" fill="url(#g{u})"/>'''
    return one(210) + one(390)
def bangle(u):
    return f'''<ellipse cx="300" cy="316" rx="178" ry="148" fill="none" stroke="url(#g{u})" stroke-width="44"/><ellipse cx="300" cy="316" rx="178" ry="148" fill="none" stroke="#ffffff66" stroke-width="4"/>
<ellipse cx="300" cy="316" rx="156" ry="128" fill="none" stroke="#00000018" stroke-width="3"/>'''
def vase(u):
    return f'''<path d="M262,100 L338,100 L330,170 C410,220 456,310 440,400 C428,470 376,508 300,508 C224,508 172,470 160,400 C144,310 190,220 270,170Z" fill="url(#m{u})"/>
<ellipse cx="300" cy="100" rx="38" ry="10" fill="url(#d{u})"/><path d="M210,260 C250,300 350,300 390,260 M184,340 C240,386 360,386 416,340" stroke="#00000018" stroke-width="4" fill="none"/>'''
def lamp(u):
    return f'''<path d="M214,110 L386,110 L424,276 L176,276Z" fill="url(#m{u})"/><path d="M214,110 L386,110 L396,150 L204,150Z" fill="#ffffff44"/>
<rect x="290" y="276" width="20" height="150" fill="url(#g{u})"/><path d="M220,508 C220,444 380,444 380,508Z" fill="url(#d{u})"/><ellipse cx="300" cy="276" rx="124" ry="12" fill="#FFF3C8" opacity=".55"/>'''
def chair(u):
    return f'''<path d="M190,120 C190,96 410,96 410,120 L430,340 L170,340Z" fill="url(#m{u})"/><rect x="150" y="332" width="300" height="76" rx="20" fill="url(#d{u})"/>
<path d="M176,408 L160,520 M424,408 L440,520 M236,408 L228,520 M364,408 L372,520" stroke="url(#g{u})" stroke-width="12" stroke-linecap="round"/><path d="M230,150 L240,320 M300,140 L300,320 M370,150 L360,320" stroke="#00000014" stroke-width="4"/>'''
def table(u):
    return f'''<ellipse cx="300" cy="260" rx="210" ry="56" fill="url(#m{u})"/><ellipse cx="300" cy="248" rx="210" ry="56" fill="url(#l{u})" opacity="0"/>
<path d="M90,260 C90,290 510,290 510,260 L510,282 C510,318 90,318 90,282Z" fill="url(#d{u})"/><path d="M180,310 L170,500 M420,310 L430,500 M300,322 L300,500" stroke="url(#g{u})" stroke-width="16" stroke-linecap="round"/>'''
def candle(u):
    return f'''<path d="M300,96 C322,128 322,150 300,168 C278,150 278,128 300,96Z" fill="url(#g{u})"/><path d="M300,168 L300,200" stroke="#2A2420" stroke-width="5"/>
<path d="M200,200 L400,200 L392,500 L208,500Z" fill="url(#m{u})"/><ellipse cx="300" cy="200" rx="100" ry="14" fill="url(#d{u})"/><rect x="236" y="300" width="128" height="86" rx="8" fill="#FBF5E8" opacity=".9"/><path d="M256,330 L344,330 M256,352 L324,352" stroke="url(#g{u})" stroke-width="5"/>'''
def bottle(u):
    return f'''<rect x="262" y="82" width="76" height="70" rx="8" fill="url(#g{u})"/><rect x="284" y="152" width="32" height="30" fill="url(#d{u})"/>
<rect x="180" y="182" width="240" height="330" rx="40" fill="url(#m{u})" opacity=".92"/><rect x="214" y="270" width="172" height="150" rx="10" fill="#FBF5E8"/><path d="M240,318 L360,318 M240,346 L330,346 M240,374 L350,374" stroke="url(#g{u})" stroke-width="5"/>
<path d="M204,214 C204,300 204,400 212,492" stroke="#ffffff55" stroke-width="8" fill="none" stroke-linecap="round"/>'''
def tube(u):
    return f'''<rect x="262" y="260" width="76" height="240" rx="8" fill="url(#g{u})"/><rect x="270" y="150" width="60" height="120" rx="6" fill="url(#d{u})"/><path d="M270,150 L330,150 L318,86 L282,86Z" fill="url(#m{u})"/>
<rect x="262" y="260" width="76" height="14" fill="#00000022"/>'''
def jar(u):
    return f'''<rect x="176" y="190" width="248" height="80" rx="14" fill="url(#g{u})"/><rect x="190" y="270" width="220" height="236" rx="26" fill="url(#m{u})"/>
<rect x="230" y="330" width="140" height="100" rx="8" fill="#FBF5E8"/><path d="M250,364 L350,364 M250,392 L330,392" stroke="url(#g{u})" stroke-width="5"/>'''
def headphones(u):
    return f'''<path d="M150,330 C130,90 470,90 450,330" stroke="url(#d{u})" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M150,330 C130,90 470,90 450,330" stroke="url(#g{u})" stroke-width="5" fill="none"/>
<rect x="112" y="300" width="84" height="170" rx="34" fill="url(#m{u})"/><rect x="404" y="300" width="84" height="170" rx="34" fill="url(#m{u})"/><circle cx="154" cy="385" r="22" fill="url(#g{u})"/><circle cx="446" cy="385" r="22" fill="url(#g{u})"/>'''
def speaker(u):
    return f'''<rect x="170" y="92" width="260" height="420" rx="34" fill="url(#m{u})"/><circle cx="300" cy="228" r="78" fill="url(#d{u})"/><circle cx="300" cy="228" r="52" fill="none" stroke="url(#g{u})" stroke-width="6"/><circle cx="300" cy="228" r="20" fill="url(#g{u})"/>
<circle cx="300" cy="404" r="62" fill="url(#d{u})"/><circle cx="300" cy="404" r="40" fill="none" stroke="url(#g{u})" stroke-width="5"/>'''
def camera(u):
    return f'''<rect x="110" y="190" width="380" height="250" rx="34" fill="url(#m{u})"/><rect x="160" y="150" width="110" height="52" rx="12" fill="url(#d{u})"/><circle cx="300" cy="316" r="96" fill="url(#d{u})"/><circle cx="300" cy="316" r="72" fill="#1E1B19"/>
<circle cx="300" cy="316" r="72" fill="none" stroke="url(#g{u})" stroke-width="6"/><circle cx="276" cy="292" r="16" fill="#ffffff44"/><rect x="408" y="212" width="52" height="30" rx="8" fill="url(#g{u})"/>'''
def device(u):
    return f'''<rect x="118" y="190" width="364" height="230" rx="24" fill="url(#m{u})"/><rect x="138" y="208" width="324" height="170" rx="10" fill="#1E1B19"/><path d="M160,360 L230,300 L280,336 L350,250 L440,340" stroke="url(#g{u})" stroke-width="6" fill="none" stroke-linejoin="round"/>
<path d="M90,440 L510,440 L486,470 L114,470Z" fill="url(#d{u})"/>'''
def keyboard(u):
    rows = ''.join(f'<rect x="{150+c*44}" y="{232+r*50}" width="36" height="38" rx="7" fill="url(#d{u})"/>' for r in range(4) for c in range(9))
    return f'<rect x="120" y="200" width="360" height="236" rx="26" fill="url(#m{u})"/>{rows}<rect x="190" y="396" width="220" height="30" rx="8" fill="url(#g{u})"/>'
def racket(u):
    return f'''<ellipse cx="300" cy="200" rx="130" ry="150" fill="none" stroke="url(#m{u})" stroke-width="26"/><ellipse cx="300" cy="200" rx="104" ry="124" fill="none" stroke="url(#g{u})" stroke-width="3"/>
<path d="M200,120 L400,280 M400,120 L200,280 M300,72 L300,330 M214,200 L386,200 M236,140 L364,140 M236,260 L364,260" stroke="#00000030" stroke-width="3"/><rect x="284" y="340" width="32" height="170" rx="12" fill="url(#d{u})"/>
<rect x="284" y="410" width="32" height="14" fill="url(#g{u})"/><rect x="284" y="440" width="32" height="14" fill="url(#g{u})"/>'''
def dumbbell(u):
    return f'''<rect x="214" y="292" width="172" height="26" rx="10" fill="url(#g{u})"/><rect x="130" y="222" width="68" height="166" rx="16" fill="url(#m{u})"/><rect x="402" y="222" width="68" height="166" rx="16" fill="url(#m{u})"/>
<rect x="92" y="252" width="42" height="106" rx="12" fill="url(#d{u})"/><rect x="466" y="252" width="42" height="106" rx="12" fill="url(#d{u})"/>'''
def mat(u):
    return f'''<rect x="150" y="150" width="300" height="320" rx="14" fill="url(#m{u})"/><ellipse cx="300" cy="150" rx="150" ry="26" fill="url(#d{u})"/><ellipse cx="300" cy="150" rx="150" ry="26" fill="none" stroke="url(#g{u})" stroke-width="5"/>
<path d="M170,230 C240,260 360,200 430,240 M170,310 C240,340 360,280 430,320 M170,390 C240,420 360,360 430,400" stroke="#ffffff30" stroke-width="5" fill="none"/>'''
def gloves(u):
    return f'''<path d="M190,190 C190,120 330,110 372,170 C410,170 440,210 424,262 L404,360 C396,420 330,440 270,432 C214,424 180,380 184,320Z" fill="url(#m{u})"/>
<ellipse cx="328" cy="216" rx="58" ry="46" fill="url(#d{u})"/><rect x="214" y="420" width="178" height="48" rx="10" fill="url(#g{u})"/><path d="M230,288 L330,298" stroke="#ffffff44" stroke-width="5"/>'''
def golfbag(u):
    return f'''<path d="M232,150 L368,150 L396,500 L204,500Z" fill="url(#m{u})"/><ellipse cx="300" cy="150" rx="68" ry="16" fill="url(#d{u})"/><rect x="204" y="300" width="192" height="90" rx="10" fill="url(#d{u})"/>
<path d="M262,150 L254,60 M300,150 L300,50 M338,150 L346,62" stroke="url(#g{u})" stroke-width="10" stroke-linecap="round"/><rect x="246" y="330" width="108" height="26" rx="6" fill="url(#g{u})"/>'''
def blanket(u):
    return f'''<path d="M130,170 L470,170 L486,420 L114,420Z" fill="url(#m{u})"/><path d="M130,170 C240,210 360,130 470,170" fill="none" stroke="#ffffff44" stroke-width="5"/>
<path d="M114,420 L486,420 L486,470 L114,470Z" fill="url(#d{u})" opacity=".4"/>''' + ''.join(f'<path d="M{128+i*24},420 L{128+i*24},470" stroke="url(#d{u})" stroke-width="5"/>' for i in range(15)) + f'''<path d="M170,250 L430,250 M170,310 L430,310 M170,370 L430,370" stroke="#00000014" stroke-width="4"/>'''
def pillow(u):
    return f'''<path d="M130,170 C200,150 400,150 470,170 C490,250 490,350 470,430 C400,450 200,450 130,430 C110,350 110,250 130,170Z" fill="url(#m{u})"/><path d="M200,220 C260,260 340,260 400,220 M200,330 C260,370 340,370 400,330" stroke="#00000018" stroke-width="4" fill="none"/><circle cx="300" cy="300" r="14" fill="url(#g{u})"/>'''
def bowl(u):
    return f'''<path d="M110,250 L490,250 C490,400 400,480 300,480 C200,480 110,400 110,250Z" fill="url(#m{u})"/><ellipse cx="300" cy="250" rx="190" ry="34" fill="url(#d{u})"/><ellipse cx="300" cy="250" rx="190" ry="34" fill="none" stroke="url(#g{u})" stroke-width="6"/><rect x="236" y="480" width="128" height="22" rx="10" fill="url(#d{u})"/>'''
def decanter(u):
    return f'''<path d="M268,90 L332,90 L326,230 C420,290 440,420 420,470 C406,508 194,508 180,470 C160,420 180,290 274,230Z" fill="url(#m{u})" opacity=".92"/><path d="M200,380 C260,400 340,400 400,380" stroke="url(#g{u})" stroke-width="5" fill="none"/><path d="M214,330 C212,380 214,440 224,484" stroke="#ffffff66" stroke-width="8" fill="none" stroke-linecap="round"/><rect x="262" y="76" width="76" height="22" rx="8" fill="url(#g{u})"/>'''
def bookends(u):
    return f'''<rect x="150" y="190" width="120" height="290" rx="12" fill="url(#m{u})"/><rect x="150" y="440" width="190" height="40" rx="10" fill="url(#d{u})"/><rect x="330" y="190" width="120" height="290" rx="12" fill="url(#m{u})"/><rect x="260" y="440" width="190" height="40" rx="10" fill="url(#d{u})"/>
<path d="M180,230 L240,230 M180,270 L240,270 M360,230 L420,230" stroke="#ffffff33" stroke-width="5"/>'''
def burner(u):
    return f'''<path d="M170,430 C170,330 430,330 430,430 L430,480 L170,480Z" fill="url(#m{u})"/><path d="M210,330 C250,280 350,280 390,330" stroke="url(#g{u})" stroke-width="8" fill="none"/>
<path d="M300,250 C330,200 270,170 300,110 M262,262 C292,216 244,190 270,140" stroke="#ffffff88" stroke-width="6" fill="none" stroke-linecap="round"/>'''
def turntable(u):
    return f'''<rect x="100" y="200" width="400" height="270" rx="24" fill="url(#m{u})"/><circle cx="270" cy="335" r="108" fill="#1E1B19"/><circle cx="270" cy="335" r="38" fill="url(#g{u})"/><circle cx="270" cy="335" r="8" fill="#1E1B19"/>
<path d="M270,335 m-92,0 a92,92 0 0 1 92,-92" stroke="#ffffff22" stroke-width="3" fill="none"/><path d="M440,230 L396,360" stroke="url(#g{u})" stroke-width="10" stroke-linecap="round"/><circle cx="446" cy="224" r="14" fill="url(#d{u})"/>'''
def stand(u):
    return f'''<path d="M300,100 C220,100 200,180 210,250 L390,250 C400,180 380,100 300,100Z" fill="url(#m{u})"/><rect x="288" y="250" width="24" height="190" fill="url(#d{u})"/><ellipse cx="300" cy="466" rx="120" ry="22" fill="url(#g{u})"/>'''
def brewer(u):
    return f'''<rect x="160" y="110" width="240" height="64" rx="14" fill="url(#d{u})"/><path d="M180,174 L380,174 L350,300 L210,300Z" fill="url(#m{u})"/><rect x="230" y="300" width="100" height="22" fill="url(#d{u})"/>
<rect x="190" y="322" width="180" height="164" rx="26" fill="url(#m{u})" opacity=".9"/><circle cx="280" cy="150" r="14" fill="url(#g{u})"/><rect x="170" y="486" width="220" height="22" rx="10" fill="url(#g{u})"/>'''
def purifier(u):
    return f'''<rect x="190" y="110" width="220" height="390" rx="36" fill="url(#m{u})"/>''' + ''.join(f'<path d="M222,{170+i*26} L378,{170+i*26}" stroke="#00000022" stroke-width="5" stroke-linecap="round"/>' for i in range(9)) + f'''<circle cx="300" cy="140" r="10" fill="url(#g{u})"/>'''
def guitar(u):
    return f'''<path d="M300,250 C250,250 240,300 270,330 C220,360 210,430 250,470 C290,510 370,510 400,460 C430,420 410,360 360,330 C390,300 370,250 300,250Z" fill="url(#m{u})"/><circle cx="318" cy="394" r="32" fill="#1E1B19"/><circle cx="318" cy="394" r="32" fill="none" stroke="url(#g{u})" stroke-width="5"/>
<rect x="306" y="60" width="26" height="200" fill="url(#d{u})" transform="rotate(8 319 160)"/><rect x="292" y="40" width="54" height="52" rx="8" fill="url(#g{u})" transform="rotate(8 319 66)"/><rect x="262" y="440" width="112" height="14" rx="6" fill="url(#g{u})"/>'''
def charger(u):
    return f'''<ellipse cx="300" cy="360" rx="190" ry="60" fill="url(#d{u})"/><ellipse cx="300" cy="338" rx="190" ry="60" fill="url(#m{u})"/><ellipse cx="300" cy="338" rx="120" ry="34" fill="none" stroke="url(#g{u})" stroke-width="6"/><ellipse cx="300" cy="338" rx="42" ry="12" fill="url(#g{u})"/>'''
def powerbank(u):
    return f'''<rect x="150" y="170" width="300" height="270" rx="36" fill="url(#m{u})"/><rect x="190" y="210" width="220" height="14" rx="7" fill="url(#g{u})"/><circle cx="410" cy="400" r="12" fill="url(#g{u})"/><rect x="190" y="330" width="130" height="14" rx="7" fill="#00000030"/><rect x="190" y="360" width="90" height="14" rx="7" fill="#00000030"/>'''
def cufflinks(u):
    return f'''<circle cx="220" cy="300" r="96" fill="url(#g{u})"/><circle cx="220" cy="300" r="70" fill="url(#m{u})"/><circle cx="380" cy="300" r="96" fill="url(#g{u})"/><circle cx="380" cy="300" r="70" fill="url(#m{u})"/><path d="M316,300 L284,300" stroke="url(#g{u})" stroke-width="8"/>'''
def pendant(u): return necklace(u)
def signet(u):
    return f'''<ellipse cx="300" cy="380" rx="112" ry="106" fill="none" stroke="url(#g{u})" stroke-width="34"/><path d="M214,200 L386,200 L404,296 L196,296Z" fill="url(#g{u})"/><path d="M254,224 L346,224 L360,276 L240,276Z" fill="url(#m{u})"/>'''
def band(u):
    return f'''<ellipse cx="300" cy="316" rx="150" ry="140" fill="none" stroke="url(#g{u})" stroke-width="40"/>''' + ''.join(f'<circle cx="{300+150*__import__("math").cos(a)}" cy="{316-140*__import__("math").sin(a)}" r="8" fill="#F6FBFF"/>' for a in [i*0.45 for i in range(0,14)])

TEMPLATES = dict(coat=coat, dress=dress, sweater=sweater, trousers=trousers, heel=heel, oxford=oxford, sneaker=sneaker, boot=boot, tote=tote,
    crossbody=crossbody, clutch=clutch, suitcase=suitcase, watch=watch, ring=ring, necklace=necklace, earrings=earrings, bangle=bangle, vase=vase,
    lamp=lamp, chair=chair, table=table, candle=candle, bottle=bottle, tube=tube, jar=jar, headphones=headphones, speaker=speaker, camera=camera,
    device=device, keyboard=keyboard, racket=racket, dumbbell=dumbbell, mat=mat, gloves=gloves, golfbag=golfbag, blanket=blanket, pillow=pillow,
    bowl=bowl, decanter=decanter, bookends=bookends, burner=burner, turntable=turntable, stand=stand, brewer=brewer, purifier=purifier, guitar=guitar,
    charger=charger, powerbank=powerbank, cufflinks=cufflinks, signet=signet, band=band, pendant=pendant)

RULES = [  # (keyword regex on lowercase title, template) — first match wins
 (r'earring', 'earrings'), (r'cufflink', 'cufflinks'), (r'signet', 'signet'), (r'eternity|band\b', 'band'), (r'ring\b', 'ring'), (r'pendant|necklace', 'necklace'),
 (r'bangle|cuff bracelet|bracelet', 'bangle'), (r'watch|chronograph|chronometer', 'watch'),
 (r'blazer|tuxedo|jacket|coat|cape|overcoat|trench|vest|overshirt|safari', 'coat'), (r'dress|kaftan', 'dress'), (r'trouser', 'trousers'),
 (r'sweater|knit|cardigan|crewneck|polo|rollneck|shirt|foulard|recovery set', 'sweater'),
 (r'stiletto|pump|sandal', 'heel'), (r'sneaker|runner', 'sneaker'), (r'boot', 'boot'), (r'loafer|oxford|derby|monk|slipper|shoe', 'oxford'),
 (r'suitcase', 'suitcase'), (r'clutch|pouch|minaudi|portfolio|envelope', 'clutch'), (r'crossbody|camera bag|hobo|bucket|shoulder', 'crossbody'),
 (r'golf', 'golfbag'), (r'bag|tote|briefcase|duffle|weekender|satchel', 'tote'),
 (r'racket|racquet', 'racket'), (r'dumbbell', 'dumbbell'), (r'yoga|mat\b', 'mat'), (r'glove', 'gloves'), (r'skipping rope', 'dumbbell'),
 (r'headphone stand|stand\b', 'stand'), (r'headphone|earphone|monitors in|in-ear', 'headphones'), (r'speaker|monitors|amplifier', 'speaker'), (r'turntable', 'turntable'), (r'camera', 'camera'),
 (r'keyboard', 'keyboard'), (r'mouse|ring with bio', 'ring'), (r'4k|monitor', 'device'), (r'charger', 'charger'), (r'power bank', 'powerbank'),
 (r'coffee|brewer|dripper|grinder', 'brewer'), (r'purifier', 'purifier'), (r'guitar', 'guitar'),
 (r'lamp|sconce', 'lamp'), (r'vase', 'vase'), (r'chair', 'chair'), (r'table', 'table'), (r'candle', 'candle'), (r'incense', 'burner'),
 (r'decanter|glass', 'decanter'), (r'bookend', 'bookends'), (r'bowl', 'bowl'), (r'duvet|throw|blanket', 'blanket'), (r'pillow', 'pillow'),
 (r'parfum|cologne|perfume|oil|mist|elixir|serum|concentrate|conditioning|treatment|cleanser', 'bottle'), (r'lipstick|lip serum|bar\b', 'tube'),
 (r'balm|cream|scrub|facial|hand', 'jar'),
]
DEFAULT = dict(fashion='coat', shoes='oxford', bags='tote', jewelry='ring', electronics='device', home='vase', beauty='bottle', sports='racket')
PALETTE_BY_CAT = dict(fashion=['camel', 'black', 'burgundy', 'navy', 'olive', 'cream', 'taupe', 'slate'], shoes=['black', 'camel', 'burgundy', 'navy', 'taupe', 'blush', 'cream'],
    bags=['camel', 'black', 'burgundy', 'emerald', 'taupe', 'navy', 'blush'], jewelry=['cream', 'slate', 'blush', 'navy'], electronics=['black', 'slate', 'taupe', 'cream', 'camel'],
    home=['cream', 'taupe', 'olive', 'camel', 'slate', 'blush', 'emerald'], beauty=['cream', 'blush', 'burgundy', 'emerald', 'camel', 'navy'], sports=['camel', 'black', 'olive', 'navy', 'emerald'])


def pick_template(cat, title):
    t = title.lower()
    for rx, name in RULES:
        if re.search(rx, t): return name
    return DEFAULT[cat]


def build(item_id, cat, title):
    h = int(hashlib.sha1(f'{item_id}{title}'.encode()).hexdigest(), 16)
    tpl = pick_template(cat, title)
    cols = PALETTE_BY_CAT[cat]
    col = COLORS[cols[h % len(cols)]]
    dark = (h >> 8) % 6 == 0
    bg = BGS[-1] if dark else BGS[(h >> 4) % (len(BGS) - 1)]
    u = f'{item_id}'
    body = TEMPLATES[tpl](u)
    shadow = '<ellipse cx="300" cy="528" rx="170" ry="16" fill="#000" opacity=".16"/>'
    return tpl, f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" role="img" aria-label="{html.escape(title, quote=True)}">
{defs(bg, col, u)}<rect width="600" height="600" fill="url(#bg{u})"/><rect width="600" height="600" fill="url(#glow{u})"/>
<path d="M-20,560 C150,520 450,520 620,560 L620,620 L-20,620Z" fill="#000" opacity=".06"/>{shadow}
<g>{body}</g></svg>'''


def main():
    src = open(os.path.join(ROOT, 'src', 'utils', 'productImages.ts'), encoding='utf-8').read()
    items = re.findall(r"\{ id: (\d+), category: '(\w+)', brand: '(?:[^'\\]|\\.)*', title: '((?:[^'\\]|\\.)*)'", src)
    made = {}
    for sid, cat, title in items:
        title = title.replace("\\'", "'")
        tpl, svg = build(int(sid), cat, title)
        open(os.path.join(OUT, f'p{int(sid):03d}.svg'), 'w', encoding='utf-8').write(svg)
        made[tpl] = made.get(tpl, 0) + 1
    print(len(items), 'illustrations written to', OUT)
    print(dict(sorted(made.items(), key=lambda x: -x[1])))


if __name__ == '__main__':
    main()
