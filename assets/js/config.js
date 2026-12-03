/* ============ CONFIGURACIÓN DEL SITIO — edita solo este archivo ============ */
window.SITE = {
  brand: 'Jorge Arreola Fotografía',     // nombre que aparece en el menú y el título
  credit: '',                            // OPCIONAL: línea de crédito bajo el copyright
  whatsapp: '529613805924',                 // WhatsApp (lada de país + número)                          // REEMPLAZA: solo dígitos con lada de país, ej. '5219991234567'
  email: 'jorgearreolafotografia.wedding@gmail.com',                             // REEMPLAZA: ej. 'hola@tudominio.com'
  vimeoId: '',                           // OPCIONAL: ID de Vimeo para el fondo de la sección Video (ej. '516772070')
  showApproxNotes: false,                 // true = muestra el aviso "aproximación pendiente de verificar" en páginas internas
  /* LOGOS — reemplaza los 3 archivos de assets/img/ (141×40 px recomendado) o cambia estas rutas */
  logos: { w: 'assets/img/logo-blanco.png', n: 'assets/img/logo-cafe.png', k: 'assets/img/logo-negro.png' },
  phoneDisplay: '961 380 5924',
  /* PANEL DEL FOTÓGRAFO — servidor (Cloudflare) del ícono de obturador */
  adminApi: 'https://jorge-arreola-fotografia-admin.pages.dev/api/v2',
  /* ACCESOS */
  access: [
    { label: 'VER AGENDA DISPONIBLE', url: 'https://jorgearreolawebmx.github.io/agenda-jorge-arreola/' },
    { label: 'DESCARGAR GALERÍAS',    url: 'https://jorgearreolawebmx.github.io/galerias-clientes/' }
  ],
  /* REDES — reemplaza las URLs */
  social: [
    { name: 'FACEBOOK',  url: 'https://www.facebook.com/jorgearreola.foto' },
    { name: 'INSTAGRAM', url: 'https://www.instagram.com/jorgearreola_fotografia/' }
  ],
    categories: [
    { id:'wedding', name:'Bodas', slug:'bodas' },
    { id:'fifteen', name:'XV años', slug:'xv-anos' },
    { id:'portraits', name:'Retratos', slug:'retratos' },
    { id:'lingerie', name:'Lencería', slug:'lenceria' },
    { id:'maternity', name:'Maternidad', slug:'maternidad' },
    { id:'babies', name:'Bebés', slug:'bebes' },
    { id:'advertising', name:'Comercial', slug:'publicidad' },
    { id:'gastronomy', name:'Gastronomía', slug:'gastronomia' },
    { id:'corporate', name:'Corporativo', slug:'corporativo' },
    { id:'muertos', name:'Día de Muertos', slug:'dia-de-muertos' }
  ],
  /* GALERÍAS — rutas dentro de assets/img/, con su texto alternativo y tamaño (w, h). Agrega o quita fotos aquí. */
  galleries: {
    "babies": [],
    "fifteen": [
      {
        "src": "assets/img/fifteen-01.jpg",
        "alt": "Quinceañera sentada frente a una fuente de piedra, con un ramo de rosas rosas",
        "w": 933,
        "h": 1400
      },
      {
        "src": "assets/img/fifteen-02.jpg",
        "alt": "Quinceañera con vestido rosa de plumas en un jardín con fuente",
        "w": 933,
        "h": 1400
      },
      {
        "src": "assets/img/fifteen-03.jpg",
        "alt": "Quinceañera de espaldas, vestido rosa con brillos, sonriendo a la cámara",
        "w": 933,
        "h": 1400
      },
      {
        "src": "assets/img/fifteen-04.jpg",
        "alt": "Quinceañera con vestido azul verdoso y corona, sentada en estudio",
        "w": 720,
        "h": 1280
      },
      {
        "src": "assets/img/fifteen-05.jpg",
        "alt": "Quinceañera con vestido blanco y dorado, mirando sobre el hombro",
        "w": 720,
        "h": 1280
      },
      {
        "src": "assets/img/fifteen-06.jpg",
        "alt": "Quinceañera con vestido rosa floral frente a un arco con flores",
        "w": 1024,
        "h": 1280
      }
    ],
    "wedding": [
      {
        "src": "assets/img/wedding-01.jpg",
        "alt": "Novios sentados sobre una roca junto a un río",
        "w": 1400,
        "h": 933
      },
      {
        "src": "assets/img/wedding-02.jpg",
        "alt": "Wedding Day: novios abrazados en el salón de recepción",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-03.jpg",
        "alt": "Wedding Day: novio con esmoquin azul y novia abrazándolo por detrás",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-04.jpg",
        "alt": "Wedding Day: novios bajo el velo con cielo azul",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-05.jpg",
        "alt": "Save the Date: pareja con tatuajes, sesión urbana y beso en iglesia",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-06.jpg",
        "alt": "Save the Date: pareja abrazada junto al lago al atardecer",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-07.jpg",
        "alt": "Save the Date: pareja con vestido amarillo, tres encuadres",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-08.jpg",
        "alt": "Save the Date: pareja en columnas de piedra, tres encuadres",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-09.jpg",
        "alt": "Save the Date: pareja a caballo en la playa al atardecer",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-10.jpg",
        "alt": "Save the Date: pareja en un balcón de arcos con cielo azul",
        "w": 1080,
        "h": 864
      },
      {
        "src": "assets/img/wedding-11.jpg",
        "alt": "Trash the Dress: novia en vestido de encaje sobre un sillón",
        "w": 1080,
        "h": 864
      }
    ],
    "portrait": [
      {
        "src": "assets/img/portrait-01.jpg",
        "alt": "Retrato de quinceañera con corona y ramo entre hojas otoñales",
        "w": 1400,
        "h": 1120
      },
      {
        "src": "assets/img/portrait-02.jpg",
        "alt": "Retrato con ojos cerrados, vestido azul verdoso y ramo de flores",
        "w": 933,
        "h": 1400
      },
      {
        "src": "assets/img/portrait-03.jpg",
        "alt": "Retrato de novia con vestido de encaje, sesión Trash the Dress",
        "w": 1080,
        "h": 864
      }
    ]
  }
};
