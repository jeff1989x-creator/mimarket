# Ensayo local de registro de pedidos

El esquema mm_ensayo sirve para pruebas en una base vacía. No conectarlo a producción. No hay clientes, claves ni un proyecto remoto configurados.

Copiar los archivos de esta carpeta a un directorio temporal. Allí ejecutar `npm install --ignore-scripts @electric-sql/pglite@0.6.3` y `node prueba.mjs`. Usa PostgreSQL en memoria con dos productos ficticios. Comprueba duplicados, cambios sobre la misma clave, colisiones de número, reversión y acceso restringido.

La función requiere una transacción de servidor. Faltan integración de catálogo, cálculo de precios, permisos operativos, sincronización con Sheets, datos de entrega, consultas fuera de catálogo y seguimiento privado. La tabla exportacion solo registra trabajo pendiente. No envía nada a Google.

Para Cloudflare Pages, ejecutar `python tools/demo.py ../demo-cloudflare` desde la raíz del repositorio y usar exclusivamente la carpeta generada como salida de prueba en otro origen. La demo excluye la cuenta de transferencia y las conexiones con la tienda. No usar la raíz del repositorio como salida.
