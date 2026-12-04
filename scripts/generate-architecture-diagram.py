# Genera docs/img/arquitectura.svg. Uso: python3 scripts/generate-architecture-diagram.py docs/img/arquitectura.svg
import sys
W, H = 1280, 760
FONT = "font-family=\"-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif\""
out = []
def a(s): out.append(s)

def box(x, y, w, h, title, sub, fill, stroke, tc="#0f172a", sc="#475569"):
    a(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>')
    lines = sub if isinstance(sub, list) else [sub]
    ty = y + h/2 - (len(lines) * 16) / 2 + 2
    a(f'<text x="{x+w/2}" y="{ty}" text-anchor="middle" font-size="15" font-weight="650" fill="{tc}">{title}</text>')
    for i, line in enumerate(lines):
        a(f'<text x="{x+w/2}" y="{ty+19+i*16}" text-anchor="middle" font-size="12" fill="{sc}">{line}</text>')

def group(x, y, w, h, label, fill, stroke, lc):
    a(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{fill}" stroke="{stroke}" stroke-width="1.5" stroke-dasharray="6 5"/>')
    a(f'<text x="{x+18}" y="{y+26}" font-size="12" font-weight="700" letter-spacing="1.2" fill="{lc}">{label}</text>')

def arrow(path, label=None, lx=0, ly=0, color="#475569", dashed=False, anchor="middle"):
    dash = ' stroke-dasharray="5 4"' if dashed else ''
    a(f'<path d="{path}" fill="none" stroke="{color}" stroke-width="1.6"{dash} marker-end="url(#arrow-{color[1:]})"/>')
    if label:
        w = len(label) * 6.4 + 12
        x0 = lx - w/2 if anchor == "middle" else lx - 6
        a(f'<rect x="{x0}" y="{ly-12}" width="{w}" height="17" rx="4" fill="#ffffff"/>')
        tx = lx if anchor == "middle" else lx
        a(f'<text x="{tx}" y="{ly}" text-anchor="{anchor}" font-size="11.5" fill="{color}">{label}</text>')

a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" {FONT} role="img" aria-label="Arquitectura: navegador con panel de gestión, store y adaptadores de Potree; servidor Node.js por capas con SQLite y ficheros en disco">')
a('<defs>')
for c in ("475569", "2563eb", "059669"):
    a(f'<marker id="arrow-{c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#{c}"/></marker>')
a('</defs>')
a(f'<rect width="{W}" height="{H}" rx="16" fill="#ffffff"/>')

# ── Navegador ──
group(30, 24, 1220, 330, "NAVEGADOR · JAVASCRIPT VANILLA (MÓDULOS ES, SIN BUILD)", "#f8fafc", "#cbd5e1", "#475569")
box(70, 120, 220, 96, "ui/", ["Panel de gestión", "listado · formulario · adjuntos"], "#dbeafe", "#3b82f6")
box(420, 120, 240, 96, "core/AnnotationStore", ["Estado único + eventos", "added · updated · removed · selected"], "#ede9fe", "#8b5cf6")
box(790, 120, 220, 96, "viewer/", ["Adaptadores de Potree", "picking · etiquetas · cámara"], "#dcfce7", "#22c55e")
box(1060, 120, 160, 96, "Potree 1.8.2", ["Dependencia", "solo API pública"], "#f1f5f9", "#64748b")
box(420, 262, 240, 62, "core/AnnotationApi", "Cliente HTTP", "#ede9fe", "#8b5cf6")

arrow("M290 168 H418", "operaciones", 354, 162)
arrow("M660 150 H788", "eventos", 724, 144)
arrow("M790 190 H662", "clic en etiqueta 3D", 726, 207)
arrow("M1010 168 H1058")
arrow("M180 120 V78 H900 V118", "viewerPort (pickPoint, getCurrentView, showDraft, clearDraft)", 540, 72, color="#2563eb", dashed=True)
arrow("M540 216 V260")

# ── Frontera HTTP ──
arrow("M540 324 V424", "REST + multipart  ·  /api/annotations  ·  /api/attachments", 548, 376, color="#059669", anchor="start")

# ── Servidor ──
group(30, 384, 1220, 346, "SERVIDOR · NODE.JS (LAS DEPENDENCIAS APUNTAN HACIA EL DOMINIO)", "#f8fafc", "#cbd5e1", "#475569")
box(420, 426, 240, 70, "http/", ["Express: rutas, presentadores,", "subida, traducción de errores"], "#ffedd5", "#f97316")
box(420, 524, 240, 70, "application/", ["AnnotationService · AttachmentService", "dependencias inyectadas"], "#fef3c7", "#f59e0b")
box(70, 524, 220, 70, "domain/", ["Validación · errores", "tipo de fichero por bytes"], "#fee2e2", "#ef4444")
box(790, 474, 220, 70, "infrastructure/", ["Repositorios SQLite", "node:sqlite + migraciones"], "#e0f2fe", "#0ea5e9")
box(790, 574, 220, 70, "infrastructure/", ["Almacén de ficheros", "nombres UUID"], "#e0f2fe", "#0ea5e9")
box(1060, 474, 160, 70, "data/annotations.db", "Metadatos", "#f1f5f9", "#64748b")
box(1060, 574, 160, 70, "data/files/", "Imágenes y ficheros", "#f1f5f9", "#64748b")
box(420, 644, 240, 56, "container.js", "Composición: crea e inyecta", "#f1f5f9", "#64748b")

arrow("M540 496 V522")
arrow("M420 559 H292", "reglas", 356, 553)
arrow("M660 548 H725 V509 H788")
arrow("M660 570 H725 V609 H788")
arrow("M1010 509 H1058")
arrow("M1010 609 H1058")
arrow("M540 644 V596", None, color="#475569", dashed=True)
a('</svg>')
open(sys.argv[1], 'w').write('\n'.join(out) + '\n')
