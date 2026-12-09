"""Genera el manual unificado sin iniciar sesiones ni modificar datos del portal."""
import base64
import html
import json
from pathlib import Path
from shutil import copyfile

from PIL import Image as PillowImage
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Flowable, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


ROOT = Path(__file__).resolve().parents[2]
DATA = json.loads((Path(__file__).with_name("contenido-actualizado.json")).read_text(encoding="utf-8"))
DOCS = ROOT / "docs"
OUTPUT = ROOT / "output" / "pdf"
OUTPUT.mkdir(parents=True, exist_ok=True)
PDF = OUTPUT / f"Manual de uso FNI - {DATA['version']}.pdf"
ASSETS = DOCS / "assets" / DATA["assetsDir"]
NAVY = colors.HexColor("#0f172a")
SLATE = colors.HexColor("#334155")
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="ManualTitle", fontName="Helvetica-Bold", fontSize=23, leading=28, textColor=NAVY, spaceAfter=12))
styles.add(ParagraphStyle(name="SectionTitle", fontName="Helvetica-Bold", fontSize=18, leading=23, textColor=NAVY, spaceAfter=12, keepWithNext=True))
styles.add(ParagraphStyle(name="SubsectionTitle", fontName="Helvetica-Bold", fontSize=12, leading=16, textColor=NAVY, spaceBefore=10, spaceAfter=6, keepWithNext=True))
styles.add(ParagraphStyle(name="ManualBody", fontName="Helvetica", fontSize=11.3, leading=15.5, textColor=SLATE, spaceAfter=9, alignment=TA_LEFT))
styles.add(ParagraphStyle(name="ManualStep", parent=styles["ManualBody"], leftIndent=21, firstLineIndent=-21, spaceAfter=8))
styles.add(ParagraphStyle(name="ManualCaption", fontName="Helvetica", fontSize=9.4, leading=12.5, textColor=SLATE, spaceAfter=10))
styles.add(ParagraphStyle(name="ManualCell", fontName="Helvetica", fontSize=10.3, leading=14, textColor=SLATE))
styles.add(ParagraphStyle(name="ManualHeaderCell", parent=styles["ManualCell"], fontName="Helvetica-Bold", textColor=colors.white))


def para(text, style="ManualBody"):
    return Paragraph(html.escape(text), styles[style])


class ScreenshotPanel(Flowable):
    """Encuadra el contenido en el PDF; conserva intacta la captura original."""
    def __init__(self, filename, width):
        Flowable.__init__(self)
        self.filename = filename
        self.source_width, self.source_height = PillowImage.open(filename).size
        self.left, self.top = 300, 112
        self.crop_width = self.source_width - self.left - 25
        self.crop_height = min(515, self.source_height - self.top - 14)
        self.width = width
        self.scale = width / self.crop_width
        self.height = self.crop_height * self.scale

    def draw(self):
        canvas = self.canv
        canvas.saveState()
        outline = canvas.beginPath()
        outline.rect(0, 0, self.width, self.height)
        canvas.clipPath(outline, stroke=0)
        bottom = self.source_height - self.top - self.crop_height
        canvas.drawImage(str(self.filename), -self.left * self.scale, -bottom * self.scale,
                         self.source_width * self.scale, self.source_height * self.scale, mask="auto")
        canvas.restoreState()
        canvas.setStrokeColor(colors.HexColor("#cbd5e1"))
        canvas.rect(0, 0, self.width, self.height, fill=0, stroke=1)


class ManualDocument(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if getattr(flowable, "manual_key", None):
            self.canv.bookmarkPage(flowable.manual_key)
            self.canv.addOutlineEntry(flowable.getPlainText(), flowable.manual_key, 0, False)


def footer(canvas, document):
    canvas.saveState()
    canvas.setFont("Helvetica", 9)
    canvas.setFillColor(SLATE)
    canvas.drawString(document.leftMargin, 25, "FNI, Fundación Belén Educa")
    canvas.drawRightString(A4[0] - document.rightMargin, 25, f"{DATA['date']}   /   {document.page}")
    canvas.restoreState()


def table(block, width):
    rows = [[para(text, "ManualHeaderCell") for text in block["headers"]]]
    rows.extend([[para(text, "ManualCell") for text in row] for row in block["rows"]])
    result = Table(rows, colWidths=[width * .30, width * .70], repeatRows=1, hAlign="LEFT")
    result.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
        ("BOX", (0, 0), (-1, -1), .5, colors.HexColor("#cbd5e1")),
        ("INNERGRID", (0, 0), (-1, -1), .4, colors.HexColor("#d9d9d9")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    return result


doc = ManualDocument(str(PDF), pagesize=A4, rightMargin=45, leftMargin=45, topMargin=43, bottomMargin=45,
                     title=DATA["title"], author="FNI", subject=DATA["subtitle"], pageCompression=1)
story = [para(DATA["title"], "ManualTitle"), para(DATA["subtitle"]), para(DATA["edition"] + ", " + DATA["date"]), Spacer(1, 8), para(DATA["intro"])]
story += [para("Encuentra tu tarea", "SectionTitle")]
for number, section in enumerate(DATA["sections"], 1):
    story.append(Paragraph(f'<link href="#section-{number}" color="#0f172a">{number}. {html.escape(section["title"])}</link>', styles["ManualBody"]))
story += [Spacer(1, 10), para("Para trabajar con PDF, comienza por los apartados 2 a 6. Para completar la evaluación, consulta el 7. Para revisar colegios, continúa con el 8. Las funciones de administración están en los apartados 9 y 10."),
          para("Las capturas muestran una demostración local con archivos ficticios. Los documentos y las opciones visibles pueden variar según tu perfil, el colegio y el estado del ciclo.", "ManualCaption")]
for number, section in enumerate(DATA["sections"], 1):
    story.append(PageBreak())
    heading = para(f'{number}. {section["title"]}', "SectionTitle")
    heading.manual_key = f"section-{number}"
    story.append(heading)
    if section.get("intro"):
        story.append(para(section["intro"]))
    for step_number, step in enumerate(section.get("steps", []), 1):
        story.append(para(f"{step_number}.  {step}", "ManualStep"))
    for subsection in section.get("subsections", []):
        story.append(para(subsection["title"], "SubsectionTitle"))
        for step_number, step in enumerate(subsection["steps"], 1):
            story.append(para(f"{step_number}.  {step}", "ManualStep"))
    if section.get("table"):
        story.extend([Spacer(1, 5), table(section["table"], doc.width), Spacer(1, 10)])
    if section.get("image"):
        story.extend([Spacer(1, 5), ScreenshotPanel(ASSETS / section["image"], doc.width), Spacer(1, 6), para(section["caption"], "ManualCaption")])
    if section.get("note"):
        story.append(para(section["note"]))
doc.build(story, onFirstPage=footer, onLaterPages=footer)
copyfile(PDF, DOCS / "manual-usuario.pdf")

markdown = ["# " + DATA["title"], "", f"{DATA['edition']}, {DATA['date']}", "", DATA["intro"], "", "[Descargar el manual actualizado en PDF](manual-usuario.pdf). [Abrir la versión web](manual-usuario.html).", "", "Los manuales separados anteriores por perfil se conservan como históricos; esta edición unificada incorpora los cambios de documentos, perfiles y seguridad.", ""]
html_sections = []
for number, section in enumerate(DATA["sections"], 1):
    title = f"{number}. {section['title']}"
    markdown += ["## " + title, ""]
    pieces = [f'<section id="section-{number}"><h2>{html.escape(title)}</h2>']
    if section.get("intro"):
        markdown += [section["intro"], ""]
        pieces.append(f"<p>{html.escape(section['intro'])}</p>")
    if section.get("steps"):
        markdown += [f"{i}. {step}" for i, step in enumerate(section["steps"], 1)] + [""]
        pieces.append("<ol>" + "".join(f"<li>{html.escape(step)}</li>" for step in section["steps"]) + "</ol>")
    for subsection in section.get("subsections", []):
        markdown += ["### " + subsection["title"], ""] + [f"{i}. {step}" for i, step in enumerate(subsection["steps"], 1)] + [""]
        pieces.append(f"<h3>{html.escape(subsection['title'])}</h3><ol>" + "".join(f"<li>{html.escape(step)}</li>" for step in subsection["steps"]) + "</ol>")
    if section.get("table"):
        block = section["table"]
        markdown += ["| " + " | ".join(block["headers"]) + " |", "| --- | --- |"] + ["| " + " | ".join(row) + " |" for row in block["rows"]] + [""]
        pieces.append("<table><thead><tr>" + "".join(f"<th>{html.escape(v)}</th>" for v in block["headers"]) + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{html.escape(v)}</td>" for v in row) + "</tr>" for row in block["rows"]) + "</tbody></table>")
    if section.get("image"):
        image_bytes = base64.b64encode((ASSETS / section["image"]).read_bytes()).decode("ascii")
        pieces.append(f'<figure><img src="data:image/jpeg;base64,{image_bytes}" alt="{html.escape(section["caption"], quote=True)}"><figcaption>{html.escape(section["caption"])}</figcaption></figure>')
        markdown += [f"![{section['caption']}](assets/{DATA['assetsDir']}/{section['image']})", ""]
    if section.get("note"):
        markdown += [section["note"], ""]
        pieces.append(f"<p>{html.escape(section['note'])}</p>")
    pieces.append('<p><a href="#contenido">Volver al contenido</a></p></section>')
    html_sections.append("\n".join(pieces))
(DOCS / "manual-usuario.md").write_text("\n".join(markdown), encoding="utf-8")
contents = "".join(f'<li><a href="#section-{n}">{html.escape(s["title"])}</a></li>' for n, s in enumerate(DATA["sections"], 1))
css = """body{margin:0;background:#f8fafc;color:#1e293b;font:18px/1.65 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:36px 24px;background:#fff}h1,h2,h3{line-height:1.25;color:#0f172a}h1{font-size:36px}h2{font-size:27px;margin-top:36px}h3{font-size:21px}section{border-top:1px solid #e2e8f0;margin-top:32px}a{color:#155e75;text-underline-offset:3px}li{margin:10px 0}table{width:100%;border-collapse:collapse;font-size:16px}th,td{border:1px solid #cbd5e1;padding:10px;vertical-align:top;text-align:left}th{background:#0f172a;color:white}figure{margin:22px 0}img{width:100%;height:auto;border:1px solid #cbd5e1}figcaption{font-size:15px;color:#475569}nav{padding:12px 0}p{margin:14px 0}@media print{body{font-size:11pt}main{padding:0}section{break-before:page}nav+section{break-before:auto}a{color:inherit}img{max-height:8cm;object-fit:contain}}"""
page = f'<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{DATA["title"]}</title><style>{css}</style><main><h1>{DATA["title"]}</h1><p>{DATA["subtitle"]}</p><p>{DATA["edition"]}, {DATA["date"]}</p><p>{html.escape(DATA["intro"])}</p><nav id="contenido" aria-label="Contenido del manual"><h2>Encuentra tu tarea</h2><ol>{contents}</ol></nav>{"".join(html_sections)}</main></html>'
(DOCS / "manual-usuario.html").write_text(page, encoding="utf-8")
(OUTPUT / f"Manual de uso FNI - {DATA['version']}.html").write_text(page, encoding="utf-8")
print(json.dumps({"pdf": str(PDF), "sections": len(DATA["sections"]), "html": str(DOCS / "manual-usuario.html")}, ensure_ascii=False))
