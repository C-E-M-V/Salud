# Salud en Familia

App privada para la familia: orientación de síntomas comunes y medicamentos de venta libre en México.
**Orientación familiar, no sustituye una consulta médica.** By Dr. Eduardo M.

- Se instala en celular y computadora (PWA) y funciona sin internet después de abrirla una vez.
- Sin cuentas ni servidor: el perfil y el historial de cada persona se guardan **cifrados** (AES-GCM con llave derivada de su PIN, PBKDF2-SHA256) solo en su aparato.
- Los PDF (nota SOAP, recomendaciones, perfil) se generan en el aparato con jsPDF (incluido, licencia MIT en `jspdf-LICENSE.txt`).
- Todos los protocolos empiezan **pendientes de revisión**. El Dr. Eduardo M. los aprueba en "Revisión del Dr. Eduardo M." y publica `aprobaciones.json` en este repositorio.

## Archivos
| Archivo | Qué es |
|---|---|
| `index.html` | Pantalla y estilos |
| `app.js` | Lógica: PIN, cifrado, perfil, consulta, evaluación, PDFs, modo revisión |
| `protocolos.js` | **Contenido clínico**: familias, protocolos por síntoma, signos de alarma, medicamentos, referencias |
| `aprobaciones.json` | Aprobaciones publicadas por el Dr. (lo genera el modo Revisión) |
| `sw.js`, `manifest.webmanifest`, íconos | Instalación y uso sin internet |
| `REVISION_CLINICA.md` | Lista de lo que el Dr. debe revisar antes de que la familia la use |

## Publicar aprobaciones
Modo Revisión → pestaña **Publicar** → *Descargar aprobaciones.json* → en GitHub: **Add file → Upload files** → arrastrar el archivo → **Commit changes**.

## Seguridad (honesto)
El PIN de 4 dígitos protege contra que otra persona abra tu perfil en el mismo aparato (bloqueo tras 5 intentos y cifrado). No resiste un ataque forense de alguien con acceso técnico al aparato. El código es público en GitHub Pages: contiene los **nombres** de la familia, nunca datos de salud.
