"""Plakát A4 s QR kódem pro zápis #BehyLudgery (na kontejner).

Spuštění: python3 docs/behyludgery-qr/plakat.py <složka s fonty Barlow> 
Fonty: BarlowCondensed-ExtraBold/-ExtraBoldItalic/-SemiBold, Barlow-Regular/-SemiBold (.ttf, Google Fonts).
Vytvoří plakat-zapis.pdf, qr-zapis.svg a qr-zapis.png vedle tohoto skriptu (PNG potřebuje pdftoppm).
"""
import os, sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, white, black
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
import subprocess
from reportlab.graphics import renderPDF, renderSVG

URL = 'https://vysledky.bkludgerovice.cz/behyludgery/zapis/'
TU = os.path.dirname(os.path.abspath(__file__))
KOREN = os.path.dirname(os.path.dirname(TU))
FONTY = sys.argv[1] if len(sys.argv) > 1 else os.path.join(TU, 'fonty')
RED, RED_DEEP, INK, MUTED, SOFT = HexColor('#c71720'), HexColor('#9e0f1c'), HexColor('#1b1918'), HexColor('#655d5b'), HexColor('#faf3f2')

for jmeno in ['BarlowCondensed-ExtraBold', 'BarlowCondensed-ExtraBoldItalic', 'BarlowCondensed-SemiBold', 'Barlow-Regular', 'Barlow-SemiBold']:
    pdfmetrics.registerFont(TTFont(jmeno, os.path.join(FONTY, jmeno + '.ttf')))


def qr(velikost, barva=black):
    w = QrCodeWidget(URL, barLevel='H', barBorder=0)
    w.barFillColor = barva
    x1, y1, x2, y2 = w.getBounds()
    d = Drawing(velikost, velikost, transform=[velikost / (x2 - x1), 0, 0, velikost / (y2 - y1), 0, 0])
    d.add(w)
    return d


# samotný QR kód (pro web, Facebook, jiné tiskoviny) – s bílým okrajem
okraj = 130  # tichá zóna = 4 moduly
from reportlab.graphics.shapes import Group, Rect
w = QrCodeWidget(URL, barLevel='H', barBorder=0); w.barFillColor = black
x1, y1, x2, y2 = w.getBounds(); k = 1000 / (x2 - x1)
d = Drawing(1000 + 2 * okraj, 1000 + 2 * okraj)
d.add(Rect(0, 0, d.width, d.height, fillColor=white, strokeColor=None))
d.add(Group(w, transform=[k, 0, 0, k, okraj, okraj]))
renderSVG.drawToFile(d, os.path.join(TU, 'qr-zapis.svg'))
# PNG přes PDF (pdftoppm z poppler-utils), 1080 px
renderPDF.drawToFile(d, os.path.join(TU, '_qr.pdf'))
subprocess.run(['pdftoppm', '-png', '-singlefile', '-scale-to', '1080', os.path.join(TU, '_qr.pdf'), os.path.join(TU, 'qr-zapis')], check=True)
os.remove(os.path.join(TU, '_qr.pdf'))

# plakát A4
W, H = A4
c = canvas.Canvas(os.path.join(TU, 'plakat-zapis.pdf'), pagesize=A4)
c.setTitle('#BehyLudgery – zápis účasti'); c.setAuthor('BK Ludgeřovice')

# záhlaví: logo + název
c.setFillColor(white); c.rect(0, 0, W, H, fill=1, stroke=0)
c.drawImage(os.path.join(KOREN, 'logo.png'), 18 * mm, H - 52 * mm, 36 * mm, 36 * mm, mask='auto', preserveAspectRatio=True)
c.setFillColor(RED); c.setFont('BarlowCondensed-ExtraBold', 22); c.drawString(60 * mm, H - 27 * mm, 'BK LUDGEŘOVICE')
c.setFillColor(INK); c.setFont('BarlowCondensed-ExtraBold', 62); c.drawString(59 * mm, H - 47 * mm, '#BehyLudgery')
c.setFillColor(RED); c.rect(0, H - 62 * mm, W, 4 * mm, fill=1, stroke=0)

# výzva
c.setFillColor(INK); c.setFont('BarlowCondensed-ExtraBold', 50)
c.drawCentredString(W / 2, H - 84 * mm, 'Jsi tu? Zapiš se!')

# QR v červeném rámu
s = 104 * mm; x = (W - s) / 2; y = H - 107 * mm - s
c.setFillColor(RED); c.roundRect(x - 15 * mm, y - 15 * mm, s + 30 * mm, s + 30 * mm, 7 * mm, fill=1, stroke=0)
c.setFillColor(white); c.roundRect(x - 11 * mm, y - 11 * mm, s + 22 * mm, s + 22 * mm, 4 * mm, fill=1, stroke=0)
renderPDF.draw(qr(s, INK), c, x, y)

# kroky
kroky = [('1', 'Naskenuj', 'fotoaparátem telefonu'), ('2', 'Vyber své jméno', 'jen poprvé, pak si ho telefon pamatuje'), ('3', 'Klepni „Jsem tady“', 'a jsi zapsaný/á')]
sirka = (W - 36 * mm) / 3; yk = y - 33 * mm
for i, (n, t, p) in enumerate(kroky):
    cx = 18 * mm + sirka * i + sirka / 2
    c.setFillColor(RED); c.circle(cx, yk + 4 * mm, 6.5 * mm, fill=1, stroke=0)
    c.setFillColor(white); c.setFont('BarlowCondensed-ExtraBold', 26); c.drawCentredString(cx, yk + 0.8 * mm, n)
    c.setFillColor(INK); c.setFont('BarlowCondensed-ExtraBold', 21); c.drawCentredString(cx, yk - 10 * mm, t)
    c.setFillColor(MUTED); c.setFont('Barlow-Regular', 10.5); c.drawCentredString(cx, yk - 15.5 * mm, p)

# patička: časy a adresa
c.setFillColor(RED); c.rect(0, 0, W, 34 * mm, fill=1, stroke=0)
c.setFillColor(white); c.setFont('BarlowCondensed-ExtraBoldItalic', 25)
c.drawCentredString(W / 2, 21 * mm, 'Každou středu · Nordic walking 17:00 · Běh 17:30')
c.setFont('Barlow-SemiBold', 12)
c.drawCentredString(W / 2, 13 * mm, 'Zápis 16:45–17:45 · bez telefonu tě zapíše parťák')
c.setFont('Barlow-Regular', 10); c.drawCentredString(W / 2, 7 * mm, URL.replace('https://', ''))
c.showPage(); c.save()
print('Hotovo:', os.listdir(TU))
