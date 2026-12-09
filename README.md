# Pre-uso de equipos (demo)

App web (PWA) para el checklist de pre-uso del operador, la aprobación del supervisor con PIN y los avisos de falla a Mantenimiento.

- **Operador:** DNI + PIN, checklist por tipo de equipo (B / M / N/A, ítems críticos con foto), horómetro con continuidad, firma, reporte de falla durante el turno y cierre con horómetro final.
- **Supervisor:** aprobación en lote o individual, rechazo con motivo, historial, guardias (21x7, 14x7…).
- **Mantenimiento:** avisos de falla con estados y N° de OT.
- **Indicadores:** cumplimiento de pre-uso, pendientes, tiempo de aprobación, equipos sin pre-uso.
- **PDF** con sello "APROBADO DIGITALMENTE" / "RECHAZADO" y reporte fotográfico.

## Configurar
- `config.js`: empresa, logo, frentes, checklists por tipo.
- Modo `demo`: todo queda en el celular. Modo `google`: pega `CODIGO_APPS_SCRIPT.txt` en Apps Script de un Google Sheet, ejecuta `CONFIGURAR`, implementa como aplicación web y copia la URL a `config.js`.
