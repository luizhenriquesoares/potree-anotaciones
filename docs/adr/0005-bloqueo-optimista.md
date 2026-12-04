# 0005. Bloqueo optimista en la edición

- **Estado:** aceptada
- **Fecha:** 2026-12-04

## Contexto
Sin usuarios, pero con varias pestañas o sesiones abiertas, dos ediciones pueden pisarse.

## Decisión
Cada anotación tiene `version`. `PATCH` exige la versión editada y actualiza con `WHERE id = ? AND version = ?`.
Si no coincide responde `409` con el estado actual; la interfaz recarga los datos y avisa.
El cliente envía solo los campos modificados (`core/changed-fields.js`).

## Alternativas descartadas
- **La última escritura gana:** pierde cambios sin avisar.
- **Bloqueo pesimista:** necesita sesiones y caducidad, desproporcionado.

## Consecuencias
Añadir o quitar adjuntos no incrementa `version`: los adjuntos se añaden o borran uno a uno y no se sobrescriben entre sí.
