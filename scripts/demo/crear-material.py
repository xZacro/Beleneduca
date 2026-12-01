from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
EXAMPLES = ROOT / 'scripts' / 'demo' / 'ejemplos'
MATERIAL = ROOT / 'scripts' / 'demo' / 'material'
EXAMPLES.mkdir(parents=True, exist_ok=True)
MATERIAL.mkdir(parents=True, exist_ok=True)
NAVY = colors.HexColor('#0f172a')
GRAY = colors.HexColor('#475569')
LINE = colors.HexColor('#cbd5e1')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='TitleFNI', fontName='Helvetica-Bold', fontSize=24, leading=29, textColor=NAVY, spaceAfter=16))
styles.add(ParagraphStyle(name='HeadFNI', fontName='Helvetica-Bold', fontSize=14, leading=19, textColor=NAVY, spaceBefore=12, spaceAfter=8))
styles.add(ParagraphStyle(name='BodyFNI', fontName='Helvetica', fontSize=10.5, leading=16, textColor=GRAY, spaceAfter=9))
styles.add(ParagraphStyle(name='SmallFNI', fontName='Helvetica', fontSize=9, leading=13, textColor=GRAY, spaceAfter=7))

def p(text, style='BodyFNI'):
    return Paragraph(text, styles[style])

def frame(canvas, doc):
    canvas.saveState()
    width, height = A4
    canvas.setFillColor(NAVY)
    canvas.rect(0, height - 10, width, 10, fill=1, stroke=0)
    canvas.setFont('Helvetica-Bold', 9)
    canvas.drawString(42, height - 34, 'FNI | DEMOSTRACIÓN LOCAL')
    canvas.setStrokeColor(LINE)
    canvas.line(42, 39, width - 42, 39)
    canvas.setFillColor(GRAY)
    canvas.setFont('Helvetica', 8)
    canvas.drawString(42, 25, 'Material de prueba - No contiene datos de estudiantes ni apoderados')
    canvas.drawRightString(width - 42, 25, f'{doc.page}')
    canvas.restoreState()

def build(target, flow):
    SimpleDocTemplate(str(target), pagesize=A4, leftMargin=42, rightMargin=42, topMargin=59, bottomMargin=53, title=target.stem, author='FNI - Demostración').build(flow, onFirstPage=frame, onLaterPages=frame)
    reader = PdfReader(target)
    assert reader.pages and all(page.extract_text() for page in reader.pages)
    return len(reader.pages)

examples = [
    ('Resolución de ejemplo CACE.pdf', 'Antecedente permanente', 'CACE', 'Versión inicial', 'Ejemplo para consultar una versión anterior en el ciclo cerrado de demostración.'),
    ('Resolución de ejemplo CACE actualizada.pdf', 'Antecedente permanente actualizado', 'CACE', 'Versión actual', 'Ejemplo que se carga una vez y se utiliza en más de un indicador y ciclo.'),
    ('Anexo de infraestructura 2026.pdf', 'Anexo del ciclo', 'CACE', 'Ciclo 2026', 'Primer archivo del ciclo para mostrar que un indicador admite varios PDF.'),
    ('Informe complementario 2026.pdf', 'Informe complementario', 'CACE', 'Ciclo 2026', 'Segundo archivo del mismo indicador; acompaña al anexo y al documento permanente.'),
    ('Resolución de ejemplo CCOC.pdf', 'Antecedente de otro colegio', 'CCOC', 'Versión actual', 'Documento separado para comprobar filtros y permisos por colegio.'),
    ('Documento para recuperar.pdf', 'Documento de recuperación', 'CACE', 'Ejemplo de Papelera', 'Este documento inicia en Papelera. Puede recuperarse durante el recorrido de prueba.'),
    ('Acta de prueba para cargar.pdf', 'Acta de prueba para cargar', 'CACE', 'Carga en vivo', 'Seleccionar este archivo al mostrar Subir documento. Su nombre debe conservarse.'),
]
for filename, title, school, version, purpose in examples:
    flow = [p('DOCUMENTO FICTICIO', 'SmallFNI'), p(escape(title), 'TitleFNI'), p('Uso exclusivo en la demostración de FNI. Sin validez institucional.'), Spacer(1, 14)]
    rows = [[p('<b>Colegio de referencia</b>'), p(school)], [p('<b>Contexto</b>'), p(version)], [p('<b>Finalidad del ejemplo</b>'), p(purpose)]]
    table = Table(rows, colWidths=[155, 355])
    table.setStyle(TableStyle([('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')), ('BOX', (0,0), (-1,-1), .5, LINE), ('INNERGRID', (0,0), (-1,-1), .3, LINE), ('VALIGN',(0,0),(-1,-1),'TOP'), ('LEFTPADDING',(0,0),(-1,-1),12), ('RIGHTPADDING',(0,0),(-1,-1),12), ('TOPPADDING',(0,0),(-1,-1),12), ('BOTTOMPADDING',(0,0),(-1,-1),5)]))
    flow += [table, Spacer(1, 24), p('Qué permite comprobar', 'HeadFNI'), p('Abrir el PDF, reconocer su nombre original, descargarlo y revisar su relación con el indicador. Los cambios del ensayo se realizan solo en la copia local.'), p('Este ejemplo no reproduce una resolución oficial, una firma ni información personal. Los nombres de colegios se utilizan únicamente como referencia.', 'SmallFNI')]
    assert build(EXAMPLES / filename, flow) == 1

flow = [p('Primera versión de Documentos', 'TitleFNI'), p('Guía para presentar y recoger observaciones', 'HeadFNI'), p('Preparación: 30 de noviembre de 2026. Presentación local; publicación sujeta a aprobación.'), p('Antes de comenzar', 'HeadFNI')]
for text in [
    'Haz doble clic en <b>Abrir FNI demo.cmd</b>, dentro de la carpeta del proyecto. Espera a que indique que FNI está lista.',
    'Se abre <b>http://127.0.0.1:4318/foundation/documents</b>. La demostración tiene sus propios datos y conserva los ensayos entre aperturas.',
    'Consulta <b>demo-local/ACCESO_DEMO.txt</b> para ingresar. Usa el perfil real de Administrador de plataforma para cargar, eliminar y recuperar.',
    '<b>Ver otro perfil</b> sirve para consultar la apariencia y navegación. Es de solo lectura; vuelve a tu perfil para demostrar cambios.',
    'Los PDF para cargar están en <b>demo-local/archivos</b>. Todos llevan una marca de documento ficticio. Se conservan nombres de colegios como referencia.',
    'Antes de compartir pantalla, abre un PDF y comprueba el acceso. Si reinicias el computador, vuelve a ejecutar el archivo de apertura.',
]: flow.append(p('- ' + text))
flow += [p('Qué se muestra en esta versión', 'HeadFNI'), p('Documentos permanentes con versiones y reutilización entre ciclos; varios PDF en un indicador; descarga individual y conjunta; eliminación y recuperación; filtros por colegio; presentación coherente entre perfiles.'), p('Qué queda pendiente', 'HeadFNI'), p('Observación de tareas con personas de Colegio y Fundación, comprobaciones adicionales de accesibilidad y móvil, definiciones institucionales de privacidad y publicación en Hostinger. Una demostración no equivale a certificación ISO ni a cumplimiento legal acreditado.'), PageBreak(), p('Guion del recorrido', 'TitleFNI'), p('Duración orientativa: 10 a 15 minutos. Mantén el foco en las tareas de la Fundación, no en detalles técnicos.')]
steps = [
    ('1. Encontrar un documento', 'Abre Documentos. Filtra por CACE y busca «Resolución». Abre el nombre de un PDF. Explica que el documento es el elemento principal de la pantalla.'),
    ('2. Mostrar varios PDF', 'En CACE / ciclo 2026, abre el indicador REX de Reconocimiento Oficial. Muestra el anexo, el informe y el permanente asociados al mismo indicador.'),
    ('3. Cargar en vivo', 'Pulsa Subir documento, selecciona colegio, ciclo e indicador y elige «Acta de prueba para cargar.pdf». Comprueba que su nombre se conserva y los archivos previos siguen presentes.'),
    ('4. Reutilizar un permanente', 'Abre Permanentes y la resolución actual de CACE. Muestra sus usos en dos indicadores. No hace falta volver a cargar el PDF cada año; una actualización se guarda como nueva versión.'),
    ('5. Descargar', 'Usa Descargar en una fila para un solo PDF. Después selecciona dos y pulsa Descargar seleccionados. Explica el resultado de una descarga conjunta sin dar protagonismo al formato del paquete.'),
    ('6. Eliminar y recuperar', 'Con un archivo ficticio del ciclo, revisa la confirmación de Eliminar y continúa. Abre Papelera y recupéralo. Para eliminar un permanente, muestra sus usos y qué evidencias cerradas se conservan.'),
    ('7. Consultar historia y permisos', 'Abre «Ciclo 2025 (demostración)»: permite consulta y descarga, con edición bloqueada. Cambia a CCOC y muestra la separación por colegio. Usa Ver otro perfil para enseñar Colegio, Fundación y Administrador; vuelve al tuyo.'),
    ('8. Recoger decisiones', 'Pide a la Fundación que intente una tarea breve. Anota sus dudas y distingue aprobación, ajustes necesarios y definiciones pendientes. No publiques hasta confirmar la decisión y su alcance.'),
]
for title, text in steps: flow.append(KeepTogether([p(title, 'HeadFNI'), p(text)]))
flow += [PageBreak(), p('Observaciones y decisión', 'TitleFNI'), p('Fecha: ____________________    Perfiles participantes: ____________________'), p('Utiliza también el archivo editable demo-local/Observaciones.md. Describe la tarea y lo observado; no adjuntes información de estudiantes ni contraseñas.')]
table = Table([[p('<b>Tarea / perfil</b>', 'SmallFNI'), p('<b>Qué ocurrió / dónde dudó</b>', 'SmallFNI'), p('<b>Ajuste y prioridad</b>', 'SmallFNI')]] + [['','',''] for _ in range(4)], colWidths=[130,230,150], rowHeights=[38,58,58,58,58])
table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#f1f5f9')),('GRID',(0,0),(-1,-1),.5,LINE),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),8)]))
flow += [table, p('Decisión de la Fundación', 'HeadFNI'), p('[ ] Pendiente   [ ] Requiere ajustes   [ ] Aprobada para preparar publicación'), p('Alcance aprobado y condiciones: ________________________________________<br/><br/>Quién confirma / fecha: ______________________________________________'), p('Después de aprobar', 'HeadFNI'), p('Revisar la versión aprobada, acordar una ventana, respaldar base y documentos juntos, aplicar las migraciones y publicar. Comprobar documentos anteriores, permisos y disponibilidad. El procedimiento técnico está en «Publicacion despues de aprobar.md»; no se ejecuta como parte de la demostración.')]
pages = build(MATERIAL / 'Guia de demostracion FNI.pdf', flow)
assert pages == 3, f'La guia debe tener tres paginas, tiene {pages}'
print(f'Material preparado: {len(examples)} PDF ficticios de una página y guía de {pages} páginas.')
