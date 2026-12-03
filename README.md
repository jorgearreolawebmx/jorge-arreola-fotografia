# Jorge Arreola Fotografía — sitio web

HTML + CSS + JavaScript puro. Sin frameworks, sin backend, sin servicios de pago.

## Cómo abrirlo
Doble clic en `index.html` (funciona sin servidor). Opcional, con servidor local:
`python3 -m http.server 8000` y abre http://localhost:8000
El único recurso externo son las tipografías Roboto de Google Fonts (si no hay internet se usa Helvetica/Arial).

## Qué editar (todo en `assets/js/config.js`)
| Qué | Dónde |
|---|---|
| Nombre, crédito, redes | `brand`, `credit`, `social` (las redes son enlaces genéricos: pon tus perfiles) |
| **Logo** (141×40 px) | Es un logotipo de texto provisional. Reemplaza `assets/img/logo-blanco.svg`, `logo-neon.svg` (dorado) y `logo-negro.svg` por tu logo real |
| **Portadas** | `assets/img/hero-fifteen\|wedding\|portrait\|video.jpg` |
| **Fotos de galería** | agrega el archivo a `assets/img/` y una línea en `galleries` (`src`, `alt`, `w`, `h`) |
| Video de fondo (sección Video) | `vimeoId`; sin ID se ve `hero-video.jpg` |
| WhatsApp y correo del formulario | `whatsapp` (solo dígitos con lada) y `email` |
| Aviso "aproximación pendiente" | `showApproxNotes: false` |

Colores y tamaños: variables `:root` (el dorado es `--accent`) al inicio de `assets/css/styles.css`.
Textos de cada página: directamente en su `index.html` (los provisionales llevan un comentario).

## Estructura
```
index.html                 Home (portada inicial + 4 paneles: Fifteen, Wedding, Portrait, Video)
fifteen|wedding|portrait/  Galería con lightbox   (APROXIMACIÓN)
contacto/                  Formulario + WhatsApp  (APROXIMACIÓN)
assets/css/styles.css      Estilos y responsive
assets/js/config.js        Configuración editable
assets/js/main.js          Header, menú emergente, pie, galería, formulario, animaciones
assets/img/                Fotos optimizadas y logo provisional
```
Header, menú emergente y pie se generan desde `main.js`, así se editan una sola vez. La portada inicial enlaza a las categorías y los fondos tienen un parallax sutil vinculado al scroll.

## Pendiente / limitaciones
- Las páginas internas son aproximaciones: el ZIP original solo traía la home.
- Tipografías Hurme/MinionPro de la referencia no se incluyeron: se usa Roboto.
- El formulario no tiene servidor: abre WhatsApp o tu app de correo con el mensaje listo. Para envío directo se necesita un servicio externo (Formspree, Web3Forms).
- Sin analítica. El ID de Google Analytics del original no se copió.
- La portada usa por ahora `hero-fifteen.jpg`; reemplázala por tu foto horizontal favorita si quieres una imagen de entrada distinta.
- El efecto de scroll replica el comportamiento visual observado en el video mediante capas de imagen ancladas al viewport y recortadas por cada sección. No utiliza ni copia código privado del sitio de referencia. No pude ejecutar una comparación automatizada en navegador en este entorno; conviene abrir la página localmente y comprobar el resultado con rueda, trackpad y móvil.
### Encuadre de las fotografías de portada

Los fondos de pantalla completa utilizan puntos focales para mantener los rostros dentro del encuadre y evitar que el recorte automático corte la cabeza. En `index.html`, cada sección de inicio incluye `data-bg-x` y `data-bg-y` (porcentaje horizontal y vertical). Ajusta esos valores entre 0 y 100 si cambias alguna fotografía. En las páginas internas, el `background-position` de `.phero` se define en el HTML de cada página.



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
