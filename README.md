# Tu Cajita Facturadora — Portal Web SaaS, Legal & Admin (v2.1.0)

Portal web comercial, centro legal (Colombia) y consola de administración SaaS para **Tu Cajita Facturadora**, un sistema Punto de Venta (POS) **offline-first** optimizado para redes **3G** con inventario, arqueo de caja, contabilidad simple, fiados y nómina.

---

## Novedades (v2.1.0 — 2026-12-21)

- **Sincronización con la app v2.1.0:** actualización de versión en barra superior y hero, destacando la **optimización para redes 3G** (sincronización delta + Service Worker v6), facturas térmicas de 80 mm y el rediseño visual completo.
- **Nueva sección de Feedback (`#feedback`):** selector de categoría, calificación 1–5 estrellas, datos opcionales y mensaje; guarda en `state.feedback` (`localStorage`) y ofrece envío directo por **correo** y **WhatsApp** prellenados.
- **Mejora visual (`css/styles.css`):** scrollbar delgado consistente y estilos responsivos (claro/oscuro) para el bloque de feedback.

---

## Características Principales

- **Landing Page Comercial (`index.html`)**:
  - Vista previa interactiva del POS (simulador de carrito y cobro en vivo).
  - Grillas simétricas y responsivas para módulos, pasos de activación y tabla de planes en COP.
  - Modal de solicitud de licencia conectado al Panel Admin y envío rápido por WhatsApp.
  - Modo claro/oscuro persistente y banner de consentimiento de cookies (Guía SIC Colombia).
- **Centro Legal Colombia (`legal.html`)**:
  - Política de Privacidad y Habeas Data (Ley 1581 de 2012).
  - Términos y Condiciones SaaS (Ley 527 de 1999 y Ley 1480 de 2011).
  - Aviso Tributario DIAN (Resolución 000165 de 2023).
  - Política de Cookies y Almacenamiento Local.
  - Derecho de Retracto, SLA y Canal PQR, con soporte para impresión/PDF.
- **Consola de Administración SaaS (`admin.html`)**:
  - Dashboard con KPIs, ingresos por plan y alertas de vencimiento.
  - Gestión de solicitudes recibidas desde la Landing Page y directorio de clientes.
  - Generador y verificador de seriales criptográficos **HMAC-SHA256** (`CAJITA-<DÍAS>D-YYMMDD-NONCE6-SIG12`).
  - Integración REST opcional con Supabase (`businesses`) y exportación segura a CSV / JSON.

---

## Estructura del Proyecto

```text
tu cajita facturadora/
├── index.html              # Landing page comercial SaaS
├── admin.html              # Consola de administración SaaS
├── legal.html              # Centro legal (normativa Colombia)
├── README.md               # Documentación del proyecto
├── assets/
│   └── favicon.svg         # Ícono de marca SVG
├── css/
│   └── styles.css          # Sistema de diseño responsivo (claro/oscuro)
└── js/
    ├── store.js            # Estado compartido, utilidades y sanitización
    ├── main.js             # Interactividad de la landing page
    ├── legal.js            # Navegación por pestañas e impresión en legal.html
    ├── admin.js            # Lógica del panel admin, autenticación y Supabase
    └── license-engine.js   # Motor criptográfico SHA-256 / HMAC-SHA256
```

---

## Inicio Rápido

Al ser un proyecto web estático (HTML, CSS y JavaScript puro sin dependencias de compilación), puedes ejecutarlo de dos formas:

### Opción 1: Servidor local (recomendado)
Desde la carpeta del proyecto, inicia cualquier servidor estático:

```bash
# Con Python 3
python -m http.server 8080

# O con Node.js (npx)
npx serve .
```

Luego abre `http://localhost:8080` en tu navegador.

### Opción 2: Apertura directa
Abre `index.html` directamente en Chrome, Edge, Firefox o Safari.

---

## Configuración del Panel Admin (`admin.html`)

1. **Primer acceso**: Al entrar por primera vez a `admin.html`, el panel detectará que no existe una cuenta configurada y te pedirá crear tu correo y contraseña de administrador (mínimo 8 caracteres).
2. **Clave secreta HMAC-SHA256**: Ve a **Configuración** e ingresa tu `VITE_LICENSE_SECRET` para habilitar la generación y verificación real de seriales compatibles con la App POS.
3. **Supabase Cloud (opcional)**: En la pestaña **Supabase Cloud** puedes ingresar tu `SUPABASE_URL` (HTTPS) y tu `SUPABASE_SERVICE_ROLE_KEY`. Por seguridad, la llave se almacena únicamente en `sessionStorage` y se elimina al cerrar sesión o la pestaña.

---

## Medidas de Seguridad Implementadas

- **Sin credenciales ni secretos hardcodeados**: No existen contraseñas ni claves HMAC embebidas en el código fuente.
- **Autenticación con hash iterado + sal**: La contraseña del administrador se almacena como hash SHA-256 iterado con sal aleatoria generada por `crypto.getRandomValues`, con comparación en tiempo constante y bloqueo temporal tras 5 intentos fallidos.
- **Content-Security-Policy (CSP) y Referrer-Policy**: Cabeceras `<meta>` restrictivas (`script-src 'self'`, `base-uri 'self'`, `form-action 'self'`) sin scripts inline.
- **Protección contra XSS y Tabnabbing**: Escapado estricto de datos dinámicos antes de renderizar en el DOM y `rel="noopener noreferrer"` en todos los enlaces externos.
- **Protección contra CSV Formula Injection**: Neutralización de celdas que comiencen con `=`, `+`, `-`, `@`, `\t` o `\r` al exportar reportes CSV.
- **Respaldos JSON sanitizados**: Al exportar respaldos desde Configuración, se excluyen hashes, sales, claves HMAC y llaves de Supabase.
- **Validación HTTPS**: Se exige protocolo `https://` para la URL de la App POS y endpoints de Supabase.

> **Nota para producción:** Si despliegas el Panel Admin en un dominio público, se recomienda mover la autenticación y las operaciones con `SUPABASE_SERVICE_ROLE_KEY` / firma HMAC a un backend seguro (por ejemplo, Supabase Edge Functions o API routes en Vercel) para evitar exponer la lógica administrativa en el navegador.

---

## Aviso Legal y Tributario (Colombia)

Tu Cajita Facturadora opera bajo la **Ley 1581 de 2012** (Habeas Data), **Ley 527 de 1999** y **Ley 1480 de 2011**. Los tickets y comprobantes generados por el POS son documentos internos de control operativo y **no sustituyen una Factura Electrónica de Venta ni un Documento Equivalente Electrónico POS validado ante la DIAN** (Resolución 000165 de 2023).
