# 0001. Potree como dependencia descargada y verificada

- **Estado:** aceptada
- **Fecha:** 2026-12-04

## Contexto
El enunciado exige no modificar el núcleo de Potree y tratarlo como dependencia. Potree no publica un paquete npm oficial
(el paquete `potree` de npm es de un tercero y está abandonado desde 2017) y la etiqueta `1.8.2` del repositorio no incluye el `build/`.

## Decisión
`npm run setup` descarga `Potree_1.8.2.zip` de las releases oficiales de GitHub, comprueba su SHA-256 y extrae en `vendor/potree/`
solo `build/`, `libs/` y dos nubes de ejemplo. `vendor/` está en `.gitignore`. El servidor lo sirve en `/potree`.

## Alternativas descartadas
- **Submódulo git:** obliga a compilar Potree con su `gulp` antiguo, que no es fiable en Node 22.
- **Paquete npm `potree`:** no es oficial.
- **Copiar el build al repositorio:** ~120 MB y facilita editarlo por error.
- **CDN:** dependería de red en cada arranque y no hay CDN oficial.

## Consecuencias
- Versión fijada y verificada; imposible modificar Potree sin que se note (se regenera).
- Requiere red la primera vez; se puede usar un zip local con `POTREE_ZIP=/ruta/al.zip npm run setup`.
