# 0004. Contenido del usuario: texto sin HTML y adjuntos tipados por sus bytes

- **Estado:** aceptada
- **Fecha:** 2026-12-04

## Contexto
`Potree.Annotation` inserta `title` y `description` como HTML (lo comprobamos en su código). Los adjuntos son ficheros arbitrarios
y algunos tipos (HTML, SVG) ejecutan scripts si el navegador los abre en el mismo origen.

## Decisión
- A Potree se le pasan nodos DOM creados con `textContent`; la interfaz propia usa `h()`, que nunca usa `innerHTML`.
- El tipo de un adjunto se detecta por su firma (PNG, JPEG, GIF, WebP). Solo esas imágenes se sirven `inline` con su tipo; el resto como `application/octet-stream` y `Content-Disposition: attachment`.
- Todas las descargas llevan `X-Content-Type-Options: nosniff` y `Content-Security-Policy: default-src 'none'; sandbox`.
- SVG no se considera imagen. Límite de tamaño y número de ficheros por subida.

## Alternativas descartadas
- **Sanear HTML (DOMPurify):** permitiría formato en la descripción, pero añade dependencia y superficie de ataque; el enunciado no pide texto enriquecido.
- **Confiar en la extensión o en el `Content-Type` del navegador:** falsificable.

## Consecuencias
Las descripciones son texto plano (se respetan los saltos de línea). Un test de API y el e2e comprueban que `<b>` se muestra literal.
