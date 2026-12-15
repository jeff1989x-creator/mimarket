# MiMarket 3.0 en desarrollo

La rama parte de 97cc2bf. No desplegar la raíz del repositorio como demo porque conserva las conexiones de producción. Usar un origen independiente para evitar que el navegador comparta almacenamiento y caché con la tienda.

## Demo sin pedidos reales

Desde la raíz ejecutar `python tools/demo.py ../demo` con una ruta nueva y luego `python -m http.server 8080 --bind 127.0.0.1 --directory ../demo`. Abrir http://127.0.0.1:8080/ con datos ficticios. La demo usa el catálogo incluido, bloquea las conexiones de datos externas y desactiva los enlaces de envío. Es normal que no verifique precios ni muestre pedidos reales.

## Pruebas

Con Python, Playwright, Chromium y Node, ejecutar desde la raíz

- `python tests/pedidos.py` para carrito, reenvío, consulta, correcciones, seguimiento, recibos, privacidad y fallos.
- `python tests/trafico.py` para simular una hora visible sin compras, en intervalos acelerados. Admite la ruta de otra versión como argumento.
- `node tests/servidor.cjs` para simular el bloqueo de escrituras, duplicados, respuesta parcial y respaldo privado.

| Consultas por pestaña en una hora | 97cc2bf | Desarrollo |
|---|---:|---:|
| Precios | 20 | 12 |
| Índices de fotografías | 60 | 12 |
| Versión | 20 | 6 |

No mide bytes transferidos, latencia, usuarios simultáneos, compras ni seguimiento. La revisión al confirmar sigue solicitando precios de más de un minuto de antigüedad.

## Validación pendiente en Google

Probar primero con una hoja independiente de estructura idéntica y datos sintéticos. El proyecto vinculado y su función doPostOriginal no están en el repositorio. Revisar la configuración de Guardia.gs antes de integrar. Probar que el navegador pueda leer la respuesta tras las redirecciones de Apps Script. Si no puede, se conserva la consulta de seguimiento. Solo la respuesta explícita ocupado permite dos reintentos con el mismo número. Un corte sin respuesta queda pendiente de conciliación. El recibo acredita el registro de filas, no el envío de WhatsApp ni la aceptación comercial. Conciliar también pedidos corregidos, que reciben un número nuevo.

Para probar Respaldo.gs, agregarlo al proyecto de la hoja de ensayo y ejecutar instalarRespaldoMiMarket como propietario. Crea una copia y configura una ejecución diaria alrededor de las 3 de la mañana de Nicaragua. Verificar la carpeta privada, abrir la copia y validar cantidades, fórmulas y restauración en otra hoja antes de usar con clientes. No incluye la hoja pública ni configuración de implementaciones. Las copias consumen Drive y no se eliminan automáticamente. Definir retención y revisar alertas de fallos antes de activarlo. Para detenerlo, quitar el activador respaldoMiMarket.

## Próxima etapa

1. Usar una vista previa de alojamiento comercial en otro dominio. Verificar la instalación, caché, rutas y actualización. Los datos locales de clientes no pasan automáticamente a otro dominio. Planificar el cambio de QR y enlace.
2. Probar PostgreSQL con datos ficticios. Reservar una clave única por pedido y guardar cabecera, líneas y evento de sincronización en una sola transacción. Mantener credenciales y validación de precios en el servidor. Restringir el acceso por rol y compartir únicamente el seguimiento del pedido autorizado.
3. Conservar Sheets para reportes. Comparar resultados con Facil POS sin duplicar escrituras operativas. Probar 100, 500 y 1.000 sesiones en infraestructura de ensayo, medir tiempos y conciliar cada intento antes de decidir un cambio de producción.
4. Mantener el sitio anterior durante la transición y volver a la versión 97cc2bf si hay discrepancias. No reemplazar hojas activas al volver atrás.
