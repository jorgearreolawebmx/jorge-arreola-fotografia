# Etapa 2 — Jorge Arreola Fotografía

## Incluido
- ZIP de Claude corregido: se elimina la entrada de carpeta mal formada.
- Encabezado blanco con logotipo café (`logo-cafe.png`), acento arena `#D6B58A`.
- Redes, correo, WhatsApp y accesos agenda/galerías conservados.
- Registro de nueve categorías en la configuración y menú.
- Páginas iniciales para las categorías adicionales.
- Panel `/admin/` con inicio de sesión por API, subsecciones y registro de videos.
- Cloudflare Pages Functions para autenticación HMAC y endpoints D1.
- Esquema SQL para categorías, subsecciones, fotos, encuadres y videos.

## Lo que requiere configuración externa
Esta entrega todavía NO sincroniza Google Drive ni implementa toda la edición de fotos (arrastrar/soltar, mover, recortar y portada) en la interfaz. Se dejaron las estructuras de base de datos y el panel inicial para completar esas funciones. No se debe considerar lista para producción hasta implementar y probar esas partes.

## Configuración de Cloudflare
1. Crear un proyecto Cloudflare Pages conectado al repositorio o subir la carpeta `jorge-arreola-web`.
2. Crear una base D1 llamada `jorge-arreola-catalogo`.
3. Ejecutar `wrangler d1 execute jorge-arreola-catalogo --remote --file=./schema.sql`.
4. En Pages > Settings > Variables and Secrets, crear `ADMIN_PASSWORD` y `SESSION_SECRET` (secreto aleatorio largo). No ponerlos en archivos públicos.
5. Reemplazar `database_id` en `wrangler.toml` por el ID real de D1 y vincular D1 con binding `DB`.
6. Desplegar de nuevo. Abrir `/admin/`.

## Importante sobre acceso
La autenticación se valida en servidor y usa cookie HttpOnly. Debes configurar los secretos antes de iniciar sesión. Este ZIP no contiene credenciales ni puede acceder a tu cuenta.

## Google Drive
La integración requiere crear un proyecto de Google Apps Script, autorizar el acceso a Drive y publicar un endpoint web app. Falta desarrollar y probar el puente y el endpoint de miniaturas; no introducir credenciales de Google en el frontend.

## Costos
No activar planes de pago ni R2. Mantener Pages, Workers y D1 en cuotas gratuitas y revisar los límites vigentes de la cuenta.


## Actualización de portada — nueve categorías
La página de inicio ahora conserva el scroll cinematográfico y presenta nueve paneles en este orden:
1. Fifteen.
2. Wedding.
3. Day of the Dead.
4. Lingerie.
5. Maternity.
6. Commercial.
7. Portrait.
8. Gastronomy.
9. Corporate.

Cada panel tiene un enlace a su página de categoría. Las portadas nuevas usan temporalmente una imagen existente del proyecto como respaldo visual; no se han inventado fotografías ni se ha conectado todavía el editor de portadas con Drive. En la siguiente integración se reemplazarán por las fotografías seleccionadas desde el administrador.


## Etapa 4 — portadas personalizadas
Se incorporaron diez portadas fotográficas proporcionadas por el fotógrafo: Retratos, Lencería, Bodas, Maternidad, Bebés, Comercial, Gastronomía, Corporativo, Día de Muertos y XV años. Se añadió la categoría Bebés y su página inicial. Las fotografías se guardan en `assets/img/covers/`.


Actualización: la fotografía IMG_8377 se utiliza como imagen principal de inicio. Orden de categorías: Wedding, Fifteen, Portrait, Lingerie, Maternity, Babies, Commercial, Gastronomy, Corporate y Day of the Dead.


## Etapa 6 — Panel administrativo ampliado

El panel `/admin/` permite iniciar sesión y administrar registros en Cloudflare D1:
- Categorías: nombre, orden y visibilidad.
- Subsecciones: nombre, carpeta Drive asociada, orden, visibilidad y eliminación del registro.
- Fotografías previamente registradas en D1: texto alternativo, encuadre X/Y, zoom, orden, visibilidad y retiro del catálogo.
- Videos: alta, edición, URL de YouTube, descripción, orden, publicación y eliminación.

### Requisitos para activar el panel
1. Crear una base D1 y enlazarla como `DB` en Cloudflare Pages.
2. Ejecutar `schema.sql` sobre esa base.
3. Configurar los secretos `ADMIN_PASSWORD` y `SESSION_SECRET` en Pages > Settings > Variables and Secrets. Usa una contraseña larga y un secreto aleatorio de al menos 32 caracteres.
4. Desplegar el proyecto y probar `/admin/`.

### Límites actuales
- La conexión y sincronización real con Google Drive todavía requiere configurar el puente de Google Apps Script y autorizarlo. El panel permite guardar IDs de carpetas, pero no lista ni importa automáticamente archivos.
- Las fotografías solo aparecerán en el panel cuando existan registros sincronizados en la tabla `photos`. El retiro de una foto elimina su registro de D1, nunca el original de Drive.
- Los cambios de categorías y fotos se guardan en D1, pero la página pública todavía conserva las portadas y galerías estáticas empaquetadas. Falta conectar el endpoint público para que los cambios del administrador se reflejen automáticamente en el sitio.
- No se ha probado el despliegue en una cuenta Cloudflare real; las variables, la base y el dominio deben configurarse allí.
