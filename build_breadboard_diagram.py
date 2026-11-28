"""Build a pictorial, electrically labeled breadboard diagram for UdaraKita (+ LCD TFT 1.44" SPI)."""

from html import escape
from pathlib import Path


OUT = Path(__file__).with_name("Skema_Perakitan_Breadboard.svg")
parts = []

INK = "#173047"
MUTED = "#526779"
RED5 = "#e86b3c"
YELLOW3 = "#d79b1a"
GROUND = "#34495e"
ANALOG = "#7955be"
DATA = "#148f83"
GREEN = "#1da46b"
REDLED = "#d84f63"
SPI_CLK = "#1f6f9f"
SPI_MOSI = "#2684b8"
SPI_CTL = "#4e6eb8"


def add(s):
    parts.append(s)


def rect(x, y, w, h, fill, stroke="none", radius=0, sw=1):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')


def line(x1, y1, x2, y2, color=INK, width=4, dash=None):
    dashed = f' stroke-dasharray="{dash}"' if dash else ""
    add(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{width}" stroke-linecap="round"{dashed}/>')


def path(d, color=INK, width=4):
    add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>')


def circle(x, y, r, fill, stroke="none", sw=1):
    add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')


def txt(x, y, value, size=20, color=INK, weight=400, anchor="start"):
    add(f'<text x="{x}" y="{y}" font-family="Arial, Helvetica, sans-serif" font-size="{size}" fill="{color}" font-weight="{weight}" text-anchor="{anchor}">{escape(value)}</text>')


def pill(x, y, value, color, width=98):
    rect(x, y - 26, width, 34, "#fff", color, 10, 2)
    txt(x + width / 2, y - 3, value, 18, color, 700, "middle")


def resistor(x1, x2, y, value, label, color):
    rect(x1, y - 17, x2 - x1, 34, "#fff", color, 8, 3)
    txt((x1 + x2) / 2, y + 6, value, 17, INK, 700, "middle")
    txt((x1 + x2) / 2, y - 25, label, 16, MUTED, 700, "middle")


def junction(x, y, color):
    circle(x, y, 7, color, "#fff", 2)


def capacitor(x, top, bottom, color_top, label, polarized=False):
    middle = (top + bottom) / 2
    a, b = middle - 8, middle + 8
    line(x, top, x, a, color_top, 5)
    line(x - 18, a, x + 18, a, INK, 4)
    line(x - 18, b, x + 18, b, INK, 4)
    line(x, b, x, bottom, GROUND, 5)
    if polarized:
        txt(x + 23, a - 2, "+", 18, RED5, 700)
    txt(x + 34, middle + 6, label, 17, INK, 700)


def pin(x, y, label, color, side="right"):
    circle(x, y, 9, "#fff", color, 3)
    if side == "right":
        txt(x - 22, y + 7, label, 18, "#fff", 700, "end")
    else:
        txt(x + 20, y + 7, label, 18, INK, 700)


def led(cx, cy, color, name):
    line(cx - 68, cy, cx - 24, cy, color, 5)
    line(cx + 24, cy, cx + 72, cy, GROUND, 5)
    circle(cx, cy, 24, color, INK, 3)
    line(cx - 9, cy + 9, cx + 7, cy - 9, "#fff", 3)
    circle(cx - 24, cy, 5, "#fff", color, 2)
    circle(cx + 24, cy, 5, "#fff", GROUND, 2)
    txt(cx - 125, cy - 26, "anoda (+)", 16, INK, 700)
    txt(cx + 30, cy - 26, "katoda (−)", 16, INK, 700)
    txt(cx + 125, cy + 34, name, 18, INK, 700)


add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 1870" role="img" aria-labelledby="title desc">')
add('<title id="title">Peta kabel breadboard UdaraKita Kelompok 7 (+ LCD TFT 1,44 SPI)</title>')
add('<desc id="desc">Diagram perakitan NodeMCU ESP8266, MQ-135, DHT11, LCD TFT 1,44 inci SPI ST7735 (MCUDEV_TFT1.44), dua LED (D1 dan D8), resistor, dan kapasitor C1 C2 C3.</desc>')
rect(0, 0, 2000, 1870, "#f3f7f8")
rect(0, 0, 2000, 12, DATA)
txt(70, 68, "UDARAKITA / PETA KABEL BREADBOARD (+ LCD TFT 1,44\" SPI)", 37, INK, 800)
txt(72, 105, "Kelompok 7 · NodeMCU V3 ESP8266 · MQ-135 · DHT11 · LCD TFT ST7735 · dua LED · tanpa PCB", 21, MUTED)
rect(1390, 38, 535, 73, "#e1f6ee", "#a3ddc7", 17, 2)
txt(1420, 68, "Wi-Fi 2,4 GHz → Blynk.Cloud + Layar Lokal", 22, "#137b5c", 700)
txt(1420, 94, "Gambar jalur listrik; pilih baris lubang yang setara saat merakit.", 16, MUTED)

# NodeMCU card
rect(72, 215, 290, 1295, "#183d43", "#102d32", 24, 3)
rect(105, 247, 130, 148, "#112d33", "#72968f", 14, 3)
rect(118, 263, 104, 114, "#0d8178", radius=9)
path("M133 293 H204 M142 319 H208 M147 345 H198", "#d7eea2", 7)
txt(170, 428, "NodeMCU V3", 25, "#fff", 800, "middle")
txt(170, 454, "ESP8266 · ESP-12E", 15, "#d1e8e5", 400, "middle")
txt(170, 474, "CH340 · 4 MB", 14, "#9bc2bc", 400, "middle")
rect(168, 1455, 98, 38, "#c0cfd2", radius=7)
txt(217, 1442, "USB data / 5 V", 17, "#d1e8e5", 400, "middle")
for y, name, color in [
    (300, "VU / 5V*", RED5), (355, "GND", GROUND), (405, "3V3", YELLOW3),
    (600, "A0", ANALOG), (820, "D2", DATA),
    (1005, "D1", GREEN), (1095, "D8", REDLED),
    (1205, "D5 (SCK)", SPI_CLK), (1255, "D7 (MOSI)", SPI_MOSI),
    (1305, "D3 (CS)", SPI_CTL), (1355, "D4 (DC)", SPI_CTL), (1405, "D0 (RST)", SPI_CTL),
]:
    pin(350, y, name, color)

# Breadboard body
rect(437, 215, 1118, 1295, "#fff", "#cfdddf", 24, 3)
txt(465, 248, "BREADBOARD", 26, INK, 800)
txt(1520, 247, "lubang/jalur mengikuti sambungan berwarna", 15, MUTED, 400, "end")
for y0, h in [(265, 220), (510, 230), (765, 150), (940, 195), (1155, 330)]:
    rect(468, y0, 1054, h, "#f9fbfa", "#dce7e5", 14, 1)
for yy in [520, 550, 580, 610, 640, 670, 700, 730, 780, 810, 840, 870, 900, 980, 1010, 1040, 1070, 1100, 1190, 1220, 1250, 1280, 1310, 1340, 1370, 1400, 1430]:
    for xx in range(500, 1500, 32):
        circle(xx, yy, 2.5, "#dce5e5")

# Zone 1: Power rails (pills shifted right of title so zero overlap)
txt(486, 286, "1  REL DAYA", 18, MUTED, 700)
line(350, 300, 1600, 300, RED5, 5)
line(350, 355, 1600, 355, GROUND, 5)
line(350, 405, 1470, 405, YELLOW3, 5)
line(640, 460, 1470, 460, GROUND, 5)
path("M350 355 H1490 V460 H1470", GROUND, 5)
line(1490, 460, 640, 460, GROUND, 5)
pill(630, 288, "+5 V", RED5)
pill(630, 343, "GND", GROUND)
pill(630, 393, "+3V3", YELLOW3)
pill(630, 448, "GND", GROUND)
capacitor(955, 300, 355, RED5, "C2 · 100 µF", True)
capacitor(1165, 405, 460, YELLOW3, "C3 · 100 nF")
txt(870, 384, "C2: + ke 5 V, − ke GND", 16, MUTED)
txt(1110, 489, "C3: 3V3 ke GND", 16, MUTED)

# MQ-135 module
rect(1600, 235, 325, 435, "#fff", "#d4e2e6", 24, 3)
txt(1630, 272, "MQ-135", 27, INK, 800)
txt(1630, 296, "modul sensor respons gas", 17, MUTED)
rect(1715, 359, 160, 165, "#aebfc2", "#78949a", 20, 4)
circle(1795, 442, 58, "#708c92", "#466772", 4)
circle(1795, 442, 28, "#e6ece9")
txt(1632, 580, "AO analog", 19, ANALOG, 700)
txt(1632, 330, "VCC 5 V", 17, RED5, 700)
txt(1632, 383, "GND", 17, GROUND, 700)
for yy, color in [(300, RED5), (355, GROUND), (600, ANALOG)]:
    circle(1600, yy, 8, "#fff", color, 3)

# Zone 2: Analog divider
txt(486, 536, "2  JALUR ANALOG MQ-135", 18, MUTED, 700)
line(350, 600, 1100, 600, ANALOG, 5)
resistor(1100, 1200, 600, "47 kΩ", "R1", ANALOG)
line(1200, 600, 1600, 600, ANALOG, 5)
junction(830, 600, ANALOG)
txt(785, 580, "TITIK ADC", 17, ANALOG, 700)
line(830, 600, 830, 635, ANALOG, 5)
rect(810, 635, 40, 56, "#fff", ANALOG, 8, 3)
txt(830, 669, "10k", 15, INK, 700, "middle")
txt(768, 666, "R2 · 1%", 17, MUTED, 700, "end")
line(830, 691, 830, 715, GROUND, 5)
line(930, 600, 930, 645, ANALOG, 5)
line(909, 645, 951, 645, INK, 4)
line(909, 661, 951, 661, INK, 4)
line(930, 661, 930, 715, GROUND, 5)
line(830, 715, 1020, 715, GROUND, 5)
txt(956, 650, "C1 · 100 nF", 17, INK, 700)
pill(1025, 727, "GND", GROUND)
txt(1160, 726, "C1 dan R2: kedua kaki bawah ke GND", 16, MUTED)

# Zone 3: DHT11
txt(486, 788, "3  SENSOR SUHU & KELEMBAPAN", 18, MUTED, 700)
line(350, 820, 1600, 820, DATA, 5)
junction(995, 820, DATA)
line(995, 820, 995, 800, DATA, 5)
rect(975, 770, 40, 30, "#fff", DATA, 8, 3)
txt(995, 791, "10k", 15, INK, 700, "middle")
line(995, 770, 995, 764, YELLOW3, 5)
pill(870, 778, "3V3", YELLOW3, 100)
line(970, 765, 995, 765, YELLOW3, 4)
txt(1030, 797, "R3 · hanya jika modul belum punya pull-up", 16, MUTED)
pill(1360, 758, "3V3", YELLOW3)
line(1458, 770, 1600, 770, YELLOW3, 5)
pill(1360, 858, "GND", GROUND)
line(1458, 870, 1600, 870, GROUND, 5)
rect(1600, 730, 325, 210, "#fff", "#d4e2e6", 24, 3)
rect(1740, 764, 105, 132, "#63bed9", "#318da9", 12, 4)
for y in [787, 819, 851]:
    for x in [1760, 1789, 1818]:
        rect(x, y, 16, 16, "#267da0", radius=2)
txt(1630, 767, "DHT11", 26, INK, 800)
txt(1630, 793, "VCC 3V3", 16, YELLOW3, 700)
txt(1630, 843, "DATA", 16, DATA, 700)
txt(1630, 893, "GND", 16, GROUND, 700)
for yy, color in [(770, YELLOW3), (820, DATA), (870, GROUND)]:
    circle(1600, yy, 8, "#fff", color, 3)

# Zone 4: Two LEDs on D1 and D8 (plenty of vertical margin above R4 & anoda)
txt(486, 964, "4  DUA LED (DIPINDAH KE D1 & D8)", 18, MUTED, 700)
line(350, 1005, 665, 1005, GREEN, 5)
resistor(665, 755, 1005, "1 kΩ", "R4", GREEN)
line(755, 1005, 1026, 1005, GREEN, 5)
led(1050, 1005, GREEN, "LED hijau (D1)")
line(1122, 1005, 1320, 1005, GROUND, 5)
line(350, 1095, 665, 1095, REDLED, 5)
resistor(665, 755, 1095, "1 kΩ", "R5", REDLED)
line(755, 1095, 1026, 1095, REDLED, 5)
led(1050, 1095, REDLED, "LED merah (D8)")
line(1122, 1095, 1320, 1095, GROUND, 5)
line(1320, 1005, 1320, 1095, GROUND, 5)
junction(1320, 1005, GROUND)
junction(1320, 1095, GROUND)
line(1320, 1050, 1360, 1050, GROUND, 5)
pill(1360, 1062, "GND", GROUND)

# Zone 5: LCD TFT 1.44" SPI (MCUDEV_TFT1.44)
txt(486, 1179, "5  LAYAR LCD TFT 1,44\" SPI ST7735 (WAJIB 3,3 V — BUKAN 5 V)", 18, MUTED, 700)
line(350, 1205, 1600, 1205, SPI_CLK, 5)
line(350, 1255, 1600, 1255, SPI_MOSI, 5)
line(350, 1305, 1600, 1305, SPI_CTL, 5)
line(350, 1355, 1600, 1355, SPI_CTL, 5)
line(350, 1405, 1600, 1405, SPI_CTL, 5)
txt(720, 1198, "D5 → SC (SCK)", 15, SPI_CLK, 700)
txt(720, 1248, "D7 → DI (MOSI)", 15, SPI_MOSI, 700)
txt(720, 1298, "D3 → CS", 15, SPI_CTL, 700)
txt(720, 1348, "D4 → RS (DC)", 15, SPI_CTL, 700)
txt(720, 1398, "D0 → RST", 15, SPI_CTL, 700)

pill(1360, 1127, "3V3", YELLOW3)
line(1458, 1115, 1525, 1115, YELLOW3, 5)
path("M1525 1115 V1155 H1600", YELLOW3, 5)
junction(1525, 1115, YELLOW3)
line(1458, 1115, 1600, 1115, YELLOW3, 5)
pill(1360, 1465, "GND", GROUND)
line(1458, 1453, 1600, 1453, GROUND, 5)

# TFT Module Card (Green PCB MCUDEV_TFT1.44)
rect(1600, 1020, 325, 490, "#e5f5ec", "#1b7a52", 24, 3)
txt(1630, 1058, "LCD TFT 1,44\"", 25, INK, 800)
txt(1630, 1082, "MCUDEV_TFT1.44 · ST7735", 15, MUTED)
rect(1755, 1135, 145, 165, "#0d2530", "#1b7a52", 12, 4)
rect(1766, 1147, 123, 18, "#1c8a5b", radius=3)
txt(1827, 1160, "UDARAKITA", 11, "#fff", 700, "middle")
txt(1827, 1193, "28.5°C | 62%", 13, "#d5f5eb", 700, "middle")
txt(1827, 1221, "ADC: 310", 12, "#d5f5eb", 700, "middle")
txt(1827, 1247, "NORMAL", 13, "#74efb8", 700, "middle")
txt(1827, 1280, "128×128 SPI", 11, "#84aeb5", 400, "middle")

tft_pins = [
    (1115, "VCC (3V3)", YELLOW3),
    (1155, "BLK / BL (3V3)", YELLOW3),
    (1205, "SC / SCK", SPI_CLK),
    (1255, "DI / MOSI", SPI_MOSI),
    (1305, "CS", SPI_CTL),
    (1355, "RS / DC", SPI_CTL),
    (1405, "RST", SPI_CTL),
    (1453, "GND", GROUND),
]
for yy, lbl, color in tft_pins:
    circle(1600, yy, 8, "#fff", color, 3)
    txt(1622, yy + 6, lbl, 16, color, 700)

# Bottom practical wiring key
rect(72, 1545, 1853, 250, "#193e45", radius=22)
txt(104, 1588, "Cara membaca dan merakit (Versi LCD TFT 1,44\" SPI)", 25, "#fff", 800)
txt(104, 1626, "● Titik bulat = sambungan. Label 5 V / 3V3 / GND yang sama berarti dihubungkan ke rel dengan nama sama.", 19, "#eaf7f3")
txt(104, 1661, "● LED dipindah ke D1 (hijau) & D8 (merah): D1/D8 → resistor 1 kΩ → anoda (+); katoda (−) → GND.", 19, "#eaf7f3")
txt(104, 1696, "● TFT MCUDEV_TFT1.44 (PCB hijau): hubungkan VCC dan BLK ke 3V3 (bukan 5 V!). Label PCB: BLK, RS(DC), RST, CS, SC, DI, GND, VCC.", 19, "#eaf7f3")
txt(104, 1731, "● C1 dan C3 tidak berpolaritas. C2 adalah elko: kaki + ke 5 V, kaki − ke GND. Pin DO MQ-135 tidak dipakai.", 19, "#eaf7f3")
txt(104, 1766, "*Ukur titik ADC sebelum menghubungkannya ke A0: harus di bawah 1 V. Periksa pin VU/5V pada NodeMCU klon Anda.", 18, "#bfdad3")
txt(76, 1836, "Warna: jingga = 5 V · kuning = 3V3 · biru gelap = GND · ungu = analog · toska = DHT11 · hijau/merah = LED · biru SPI = TFT", 18, MUTED)
add('</svg>')

OUT.write_text("\n".join(parts) + "\n", encoding="utf-8")
print(OUT)
try:
    import fitz
except ImportError:
    pass
else:
    png = OUT.with_suffix(".png")
    document = fitz.open(OUT)
    document[0].get_pixmap(alpha=False).save(png)
    document.close()
    print(png)
