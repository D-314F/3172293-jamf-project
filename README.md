# JAMF — Sistema de Gestión Gastronómica POS (v2.0.0)

Sistema integral de Punto de Venta (**POS Marca Blanca / White-Label**) diseñado para la operación en tiempo real de restaurantes, cafeterías y negocios gastronómicos. Combina toma de comandas sobre mapa 2D de mesas, pantalla de cocina en vivo (**KDS**), arqueo y cierre **multicaja** con aislamiento financiero por cajero, control transaccional de inventario, autenticación en dos pasos (**2FA TOTP**), recuperación real por correo (**SMTP**) y personalización total de marca y colores (**Claro / Oscuro**).

- **Despliegue Frontend (Producción):** [https://jamf-project.pages.dev](https://jamf-project.pages.dev)
- **Versión actual:** `2.0.0`
- **Licencia:** [MIT](./LICENSE)

---

## Tabla de Contenidos

1. [Módulos y Características Principales](#módulos-y-características-principales)
2. [Stack Tecnológico](#stack-tecnológico)
3. [Arquitectura del Repositorio](#arquitectura-del-repositorio)
4. [Requisitos e Instalación Local](#requisitos-e-instalación-local)
5. [Migraciones de Base de Datos](#migraciones-de-base-de-datos)
6. [Referencia de Endpoints API](#referencia-de-endpoints-api)
7. [Flujo de Trabajo Git y Despliegue](#flujo-de-trabajo-git-y-despliegue)
8. [Autores](#autores)

---

## Módulos y Características Principales

### 1. Seguridad, Autenticación, 2FA y RBAC Granular
- Autenticación mediante **JWT** (`jsonwebtoken`) y contraseñas cifradas con **`bcrypt`**.
- **Autenticación en Dos Pasos (2FA TOTP):** vinculación mediante código **QR** compatible con apps autenticadoras estándar (Google Authenticator / Authy) y desafío de teléfono enmascarado.
- **Recuperación Real de Contraseña:** envío de códigos **OTP** de 6 dígitos hasheados mediante **SMTP** (`nodemailer`).
- **Centro de Asistencia en Login:** modal estructurado para enviar tickets directamente al correo de soporte configurado por el negocio.
- **Protección contra fuerza bruta:** bloqueo automático de cuenta por 10 minutos tras 3 intentos fallidos consecutivos, con desbloqueo automático al expirar la ventana.
- **Control de Acceso Basado en Roles y Permisos (`RBAC`):** permisos granulares desacoplados (`list`, `create`, `edit`, `delete`, `report`) e inmunidad de superusuario validados tanto en UI como en middlewares de Express.
- **Perfil de Usuario:** recorte circular interactivo para fotografía de avatar.
- Validación estricta de esquemas con **`Joi`** en el backend y **`Zod`** en el frontend.

### 2. Menú Digital Resiliente y Catálogo de Platillos
- Catálogo interactivo con búsqueda instantánea, filtrado por categorías y carga de fotografías (`Multer`).
- **Prevención de duplicados:** índice único normalizado (`LOWER(TRIM(dish_name))`) con respuesta `409 Conflict`.
- **Resiliencia de red:** control de *timeouts* con pantalla de reconexión y *placeholders* automáticos cuando una imagen externa o local no está disponible.

### 3. Mapa 2D Interactivo de Pisos, Mesas y Mega-Menu
- **Mega-Menu en Navbar:** barra fija con tendencias reales de platillos basadas en órdenes pagadas, acceso directo al menú, sección administrativa separada y alertas operativas compactas.
- **Gestión de Mesas y Pisos:** módulo administrativo con planos/imágenes de fondo por piso, validación estricta de nombres y duplicados, y selector móvil/tablet optimizado para toma de comandas con selección de mesa por pasos y barra de carrito acoplada.
- Soporte para modalidades de atención **En Sala**, **Para Llevar** y **Domicilio**.

### 4. Comandas y Control Transaccional de Stock
- Creación y edición de órdenes multi-platillo con notas específicas para cocina.
- Descuento y reversión automática de existencias dentro de transacciones PostgreSQL con bloqueo de fila (`SELECT ... FOR UPDATE`), sincronizando el stock del platillo con su insumo vinculado en inventario.

### 5. Pantalla de Cocina en Tiempo Real — KDS (`/dashboard/kitchen`)
- Tablero operativo dedicado para cocineros con **actualización automática cada 15 segundos**.
- Ordenamiento cronológico **FIFO** (*First-In, First-Out*) para priorizar las comandas con mayor tiempo de espera.
- Semáforo visual por minutos transcurridos y transición rápida de estados (`Pendiente` -> `En preparación` -> `Entregada`) sin exponer precios ni datos financieros de caja.

### 6. Cajas Registradoras y Arqueo Multicaja en 2 Niveles (`/dashboard/cash-register`)
- **Nivel 1 — Lobby de Cajas Físicas:** catálogo real en PostgreSQL (`cash_registers`, ej. `CAJA-01`, `CAJA-02`), creación de nuevas terminales restringida a Administradores e historial filtrable por fecha.
- **Nivel 2 — Operación de Turno y Arqueo:** apertura con base inicial, campos monetarios con separador automático de miles (`$50.000`, `$200.000`), cobro en efectivo/datáfono/transferencia con cálculo de devuelta, tabla de movimientos de efectivo y conciliación de cierre (*Cuadre exacto*, *Sobrante* o *Faltante*).
- **Blindaje operativo y concurrencia:**
  - *Propiedad de turno:* un cajero no puede operar ni cerrar la caja abierta por otro compañero (`403 Forbidden`).
  - *Privacidad financiera (Mínimo Privilegio):* el backend oculta los montos y el historial de turnos ajenos para usuarios no administradores.
  - *Anti-doble cobro:* bloqueo atómico en PostgreSQL (`409 Conflict`) si dos cajas intentan cobrar la misma orden simultáneamente.

### 7. Configuración Marca Blanca — White-Label (`/dashboard/settings`)
- Panel exclusivo para Administradores organizado en **3 pestañas MD3** (*Negocio y Soporte*, *Tirilla e Impuestos* y *Colores del POS*) con **vista previa en tiempo real de tirilla térmica de 80 mm**.
- **Identidad y Colores Dinámicos:** logotipo personalizado en Navbar, colores independientes para **Modo Oscuro y Modo Claro** con autocompletado por nombre en español / HEX / RGB y validación de contraste **WCAG 3:1**.
- Parametrización en base de datos sin tocar código: nombre comercial, eslogan, NIT/identificación fiscal, régimen tributario, dirección, teléfono, responsable/correo de soporte, prefijo de numeración, etiqueta y porcentaje de impuesto, símbolo de moneda y pie de tirilla.
- Integrado dinámicamente con el modal de pago, descarga de comprobante PDF (`jsPDF`), impresión térmica directa, `Home`, `Login` y `Footer`.

### 8. Inventario, Proveedores y Reportes Corporativos
- Gestión completa de proveedores e insumos con estados automáticos (`Disponible` / `Agotado`).
- Motor de exportación configurable a **PDF** (`jspdf` + `jspdf-autotable`) y **Excel `.xlsx`** (`xlsx`) en los módulos de Usuarios, Platillos, Órdenes, Inventario y Proveedores.

---

## Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router DOM 7 (`React.lazy` code-splitting), TanStack Table 8, Zod 4, Lucide React, SweetAlert2, jsPDF, SheetJS (`xlsx`) |
| **Backend** | Node.js (ES Modules), Express 5, PostgreSQL (`pg`), JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `Joi`, `Multer`, `cors`, `dotenv` |
| **Calidad y Rendimiento** | ESLint 10, Material Design 3 (`>= 48x48px` touch targets), temas Claro/Oscuro mediante CSS Variables, metadatos SEO y división de chunks por ruta |

---

## Arquitectura del Repositorio

```text
3172293-jamf-project/
├── backend/
│   ├── database/
│   │   ├── migrations/        # Migraciones SQL secuenciales (0001 a 0029)
│   │   └── schemas/           # Esquemas base de referencia
│   ├── src/
│   │   ├── config/            # Pool de conexión PostgreSQL (local o DATABASE_URL SSL)
│   │   ├── features/          # Módulos por dominio (auth, users, dishes, orders, tables,
│   │   │                      # cash, settings, inventory, providers, permissions, groups,
│   │   │                      # access, uploads)
│   │   ├── middlewares/       # authenticateToken, requirePermission, requireRole, validateBody
│   │   ├── app.js             # Configuración de Express, CORS y montaje de rutas /api/*
│   │   └── server.js          # Punto de arranque HTTP
│   ├── uploads/               # Almacenamiento local de imágenes subidas
│   ├── .env.example           # Plantilla de variables de entorno del servidor
│   └── package.json
├── frontend/
│   ├── public/                # Activos estáticos, favicon, robots.txt y _redirects (SPA)
│   ├── src/
│   │   ├── app/               # Router principal con carga diferida (React.lazy + Suspense)
│   │   ├── assets/            # Logotipos y recursos gráficos
│   │   ├── features/          # Vistas, componentes, servicios, esquemas y reportes por módulo
│   │   ├── shared/            # Sistema de diseño reutilizable (Button, Input, Select, Modal,
│   │   │                      # DataTable, Card, Dropdown, Navbar, Footer, ThemeContext)
│   │   └── styles/            # Tokens de diseño, variables semánticas y estilos globales
│   ├── .env.development       # Configuración local de VITE_API_URL
│   └── package.json
├── LICENSE                    # Licencia MIT
└── README.md
```

---

## Requisitos e Instalación Local

### Requisitos previos
- **Node.js** `>= 20.x` y **npm**
- **PostgreSQL** `>= 15` (probado en PostgreSQL 18)

### 1. Clonar el repositorio
```bash
git clone https://github.com/D-314F/3172293-jamf-project.git
cd 3172293-jamf-project
```

### 2. Configurar y ejecutar el Backend (`http://localhost:4000`)
```bash
cd backend
npm install
```

Crea un archivo `backend/.env` tomando como guía `backend/.env.example`:

```env
PORT=4000

# Conexión PostgreSQL local
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=tu_password_aqui
DB_NAME=jamf_db

# Alternativa para PostgreSQL en la nube (Neon / Supabase / Render):
# DATABASE_URL=postgresql://usuario:password@host/db?sslmode=require

# Seguridad JWT
JWT_SECRET=define_un_secreto_largo_y_seguro
JWT_EXPIRES=8h

# Orígenes permitidos separados por coma
CORS_ORIGIN=http://localhost:5173,https://jamf-project.pages.dev
```

Inicia el servidor en modo desarrollo:
```bash
npm run dev
```

### 3. Configurar y ejecutar el Frontend (`http://localhost:5173`)
En una nueva terminal:
```bash
cd frontend
npm install
```

Verifica que `frontend/.env.development` apunte a tu backend local:
```env
VITE_API_URL=http://localhost:4000/api
```

Inicia la aplicación:
```bash
npm run dev
```

Scripts adicionales en `frontend/`:
- `npm run lint`: validación estática con ESLint.
- `npm run build`: compilación optimizada de producción en `frontend/dist`.
- `npm run preview`: previsualización local del build de producción.

---

## Migraciones de Base de Datos

Crea la base de datos `jamf_db` en PostgreSQL y ejecuta en orden los scripts de `backend/database/migrations/` (`0001_create_users_table.sql` hasta `0035_add_whitelabel_colors.sql`).

Notas sobre las migraciones recientes (`v1.0.0` -> `v2.0.0`):
- `0026_create_restaurant_tables.sql` y `0030_add_floor_background_image.sql`: catálogo de pisos, mesas 2D e imágenes de fondo por piso.
- `0027_unique_dish_name.sql`: depuración de platillos duplicados e índice único `idx_dishes_unique_name`.
- `0028_create_cash_shifts.sql`: tablas `cash_registers`, `cash_shifts` y columnas `cash_shift_id` / `paid_at` en `orders`.
- `0029_create_restaurant_settings.sql`, `0031_add_restaurant_logo.sql`, `0033_add_support_contact_settings.sql` y `0035_add_whitelabel_colors.sql`: tabla singleton `restaurant_settings` con logotipo, contacto de soporte y paleta White-Label Claro/Oscuro.
- `0032_password_reset_codes.sql` y `0034_add_2fa_and_recovery_phone.sql`: recuperación de contraseña por OTP SMTP y autenticación en dos pasos (2FA TOTP).

---

## Referencia de Endpoints API

| Ruta Base | Descripción | Protección |
| :--- | :--- | :--- |
| `GET /api/health` | Estado de salud del servicio (`jamf-backend`) | Público |
| `/api/auth` | Inicio de sesión, perfil autenticado y recuperación | Público / JWT |
| `/api/users` | Gestión de usuarios del sistema | JWT + Permisos `user.*` |
| `/api/dishes` | Menú público (`GET`) y CRUD de platillos | `GET` Público / Escritura con JWT + `dish.*` + `Joi` |
| `/api/orders` | Comandas, cambios de estado, stock y cobros | JWT + Permisos `order.*` + `Joi` |
| `/api/tables` | Consulta de mapa de mesas y edición de layout | `GET` JWT / Edición solo `Administrador` |
| `/api/cash-shifts` | Cajas físicas, apertura/cierre de turno e historial | JWT + `order.*` (`POST /registers` solo `Administrador`) |
| `/api/settings` | Configuración Marca Blanca del restaurante | `GET` Público / `PUT` solo `Administrador` |
| `/api/inventory` | Control de insumos y existencias | JWT + Permisos `inventory.*` |
| `/api/providers` | Directorio y gestión de proveedores | JWT + Permisos `provider.*` |
| `/api/permissions` | Catálogo de permisos del sistema | JWT + Administrador |
| `/api/groups` | Roles/grupos y matriz de permisos | JWT + Administrador |
| `/api/access` | Verificación de permisos efectivos por usuario | JWT |
| `/api/uploads` | Carga de imágenes de platillos y avatares | JWT + `Multer` |

---

## Flujo de Trabajo Git y Despliegue

El proyecto sigue un flujo organizado por ramas protegidas:
- **`main`**: rama estable de producción (`v2.0.0`).
- **`dev`**: rama principal de integración continua donde convergen las nuevas funcionalidades probadas.
- **`feat/*`, `fix/*`, `docs/*`**: ramas de trabajo específicas integradas hacia `dev` mediante Pull Request con verificación automática de build en **Cloudflare Pages** (configurado con directorio raíz `frontend`, comando `npm run build` y salida `dist`).

---

## Autores

Proyecto formativo **SENA — Análisis y Desarrollo de Software (Ficha 3172293)**:

- **Fabián Guzmán Villegas**
- **James Machado Hernández**
- **Maycol Stiven Silva**

Distribuido bajo la licencia [MIT](./LICENSE).
