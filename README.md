# Aula al Día · Gestión académica

[English](README.en.md)

Estudiantes, docentes y administradores comparten una plataforma con vistas distintas para horarios, notas y comunicación escolar.

[Sitio público](https://aula-al-dia-frontend.vercel.app) · [Rutas de la aplicación](src/App.jsx) · [Recorridos de extremo a extremo](e2e)

## Demo local grabada

El recorrido muestra el panel docente, las materias y los mensajes. Se grabó con Playwright contra Django y una base SQLite local con datos ficticios.

[Ver video (WebM)](docs/demo/walkthrough.webm) · [Ver materias](docs/demo/subjects.png) · [Ver mensajes](docs/demo/messages.png) · [Preparar datos ficticios](https://github.com/HeberYesid/AulaAlDia-backend-public#probar-con-datos-de-demostración)

![Panel docente de Aula al Día con datos ficticios](docs/demo/dashboard.png)

## Recorrido para revisar el proyecto

Abre la [portada pública](https://aula-al-dia-frontend.vercel.app/home) y la [pantalla de ingreso](https://aula-al-dia-frontend.vercel.app/login). Los paneles requieren cuenta y permisos de institución. El 31 de diciembre de 2026, la API que usa Vercel devolvió HTTP 503 en la ruta de salud. Para probar el ingreso y los paneles, ejecuta la API y el frontend en local. El [recorrido de Playwright](docs/04-quality/e2e-api-real.md) usa cuentas ficticias y una API desechable para comprobar el ingreso y el aislamiento de materias entre dos instituciones.

```mermaid
flowchart LR
    Browser["Navegador"] --> Providers["React: estado de sesión y tema"]
    Providers --> Router["React Router: rutas públicas y protegidas"]
    Router --> Screens["Vistas por rol"]
    Screens --> Client["Axios: sesión, renovación e institución"]
    Client --> API["API Django REST"]
```

- Las rutas y los permisos de navegación se pueden seguir desde [App.jsx](src/App.jsx). La API aplica los permisos sobre los datos.
- El [cliente Axios](src/api/axios.js) concentra la renovación de sesión. El [ADR de renovación](docs/05-adr/0003-silent-token-refresh.md) recoge esa decisión y el [ADR de estilos](docs/05-adr/0004-css-vars-tenant-branding.md) explica el uso de variables CSS para la identidad de cada institución.
- [Frontend CI](https://github.com/HeberYesid/AulaAlDia-frontend/actions/workflows/ci.yml) instala desde el lockfile y ejecuta lint, build, integración y cobertura. El recorrido en navegador con PostgreSQL está definido en el [workflow manual del backend](https://github.com/HeberYesid/AulaAlDia-backend-public/actions/workflows/aula-e2e.yml). GitHub Actions está desactivado en la copia pública del backend. Para reproducir las pruebas, sigue la guía local.

## Tabla de contenidos

1. [Tecnologías](#tecnologías)
2. [Requisitos previos](#requisitos-previos)
3. [Configuración del entorno](#configuración-del-entorno)
4. [Inicio rápido](#inicio-rápido)
5. [Scripts disponibles](#scripts-disponibles)
6. [Variables de entorno](#variables-de-entorno)
7. [Estructura del proyecto](#estructura-del-proyecto)
8. [Roles y funcionalidades](#roles-y-funcionalidades)
9. [Testing](#testing)
10. [Despliegue](#despliegue)
11. [Guía de diseño](#guía-de-diseño)
12. [Contribución y GitHub Flow](#contribución-y-github-flow)

---

## Tecnologías

| Herramienta | Versión | Propósito |
|---|---|---|
| React | 18.3 | UI declarativa basada en componentes |
| Vite | 7 | Bundler y servidor de desarrollo |
| React Router DOM | 6 | Enrutamiento SPA |
| Axios | 1 | Cliente HTTP hacia la API REST |
| React Big Calendar | 1 | Calendario académico interactivo |
| Lucide React | 0.575 | Iconografía SVG |
| React Joyride | 2 | Tour guiado de bienvenida |
| date-fns | 4 | Utilidades de fecha |
| jwt-decode | 4 | Decodificación de JWT en cliente |
| @react-oauth/google | 0.12 | Autenticación OAuth con Google |
| Vitest | 4 | Framework de pruebas unitarias e integración |

---

## Requisitos previos

- **Node.js** `^20.19.0` o `>=22.12.0`, según la versión de Vite del lockfile.
- **pnpm** 10.24.0, fijado en `package.json`.
- Una instancia del **backend AulaAlDia** corriendo (por defecto en `http://127.0.0.1:8000`)

---

## Configuración del entorno

```bash
# 1. Instalar dependencias
pnpm install --frozen-lockfile

# 2. Crear el archivo de variables de entorno
cp .env.example .env   # Linux / macOS
copy .env.example .env # Windows (PowerShell)

# 3. Editar .env con los valores reales (ver sección de variables)
```

---

## Inicio rápido

```bash
pnpm dev
```

La aplicación queda disponible en **http://localhost:5173**.

---

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `pnpm dev` | Servidor de desarrollo con HMR |
| `pnpm build` | Build de producción en `dist/` |
| `pnpm preview` | Previsualizar el build de producción |
| `pnpm lint` | Análisis estático con ESLint |
| `pnpm lint:fix` | Corrección automática de errores de lint |
| `pnpm test` | Pruebas en modo watch (Vitest) |
| `pnpm test:run` | Pruebas una sola vez |
| `pnpm test:integration` | Únicamente las pruebas de integración (`src/integration`) |
| `pnpm test:coverage` | Cobertura de código con `@vitest/coverage-v8` |
| `pnpm test:ui` | Interfaz visual de Vitest |

### Quality gate completo

```bash
pnpm lint && pnpm build && pnpm test:integration && pnpm test:coverage
```

---

## Variables de entorno

Copia `.env.example` a `.env` y ajusta los valores:

| Variable | Ejemplo | Descripción |
|---|---|---|
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | URL base de la API REST del backend |
| `VITE_GOOGLE_CLIENT_ID` | `123456.apps.googleusercontent.com` | Client ID de Google OAuth 2.0; si se deja vacío, no aparece el inicio de sesión con Google |
| `VITE_TURNSTILE_SITE_KEY` | `0x4AAAAAAB195...` | Site key de Cloudflare Turnstile (CAPTCHA) |
| `VITE_SUPPORT_CONTACT_EMAIL` | `support@aulaaldia.com` | Correo mostrado en la página de contacto |

> Las variables que empiezan con `VITE_` son expuestas al cliente. No incluyas secretos en el frontend.

---

## Estructura del proyecto

```
src/
├── api/                  # Clientes HTTP (Axios) y definición de endpoints
├── components/           # Componentes reutilizables (Sidebar, NavBar, etc.)
├── constants/            # Constantes globales de la aplicación
├── hooks/                # Custom React Hooks
├── integration/          # Pruebas de integración
├── pages/                # Vistas por ruta (una carpeta / archivo por página)
│   ├── curriculums/      # Gestión de currículos, grados, secciones y cursos
│   └── messaging/        # Sistema de mensajería interna
├── state/                # Contextos globales (AuthContext, ThemeContext)
├── styles/               # Estilos compartidos y variables CSS
├── test/                 # Utilidades de prueba (setup, mocks)
├── utils/                # Funciones de utilidad genéricas
├── App.jsx               # Árbol de rutas principal
└── main.jsx              # Punto de entrada de la aplicación
```

---

## Roles y funcionalidades

### 👩‍🎓 Estudiante / Tutor
- Dashboard personal con estadísticas y materias
- Mis Materias y detalle de ejercicios
- Mis Boletines y Mis Resultados
- Calendario académico y Horarios
- Registro de ausencias
- Mensajería interna
- Notificaciones
- Observador del estudiante
- Evaluaciones docentes

### 👨‍🏫 Docente
- Dashboard con listado de clases y estadísticas
- Gestión de materias y ejercicios
- Registro de asistencia y historial
- Calendario y horarios
- Mensajería y notificaciones

### 🛠️ Administrador
- Panel de administración con métricas globales
- Gestión de usuarios (crear, editar, importar CSV)
- Configuración académica (años escolares, grados, secciones, cursos, currículos)
- Boletines, noticias y tickets de soporte
- Asistencia docente
- Auditoría de operaciones
- Panel comercial multi-tenant

---

## Testing

Las pruebas usan **Vitest** + **@testing-library/react**.

```bash
# Correr todas las pruebas
pnpm test:run

# Solo integración
pnpm test:integration

# Reporte de cobertura
pnpm test:coverage
```

Los archivos de prueba viven junto al código en carpetas `__tests__/` dentro de cada módulo.
Para correr `pnpm test:e2e`, sigue la [guía de E2E contra la API real](docs/04-quality/e2e-api-real.md).

---

## Despliegue

El proyecto incluye configuración lista para **Vercel** (`vercel.json`) y **nginx** (`nginx.conf`).

### Vercel
El archivo `vercel.json` redirige todas las rutas al `index.html` para el enrutamiento SPA. Basta con conectar el repositorio en Vercel y configurar las variables de entorno de producción.

### Docker / nginx
`nginx.conf` sirve los archivos estáticos del build y redirige las rutas al `index.html`. Flujo típico:

```bash
pnpm build
# Copiar dist/ al servidor nginx o construir la imagen Docker
```

> Las variables de entorno de producción deben configurarse **antes** del build, ya que Vite las incrusta en el bundle en tiempo de compilación.

---

## Guía de diseño

El sistema de diseño está inspirado en Notion: paleta de neutros cálidos, tipografía con compresión a escala, bordes sutiles y sombras multicapa de baja opacidad. Consulta [`DESIGN.md`](./DESIGN.md) para ver la especificación completa de colores, tipografía, componentes y comportamiento responsive.

El tour de bienvenida integrado con **React Joyride** puede resetearse desde el perfil del usuario o directamente desde la consola del navegador. Consulta [`RESET_TOUR.md`](./RESET_TOUR.md) para más detalles.

---

## Contribución y GitHub Flow

Este repositorio usa GitHub Flow adaptado con rama base `develop`.

- Flujo, convenciones y checklist: `CONTRIBUTING.md`
- Plantilla de PR: `.github/PULL_REQUEST_TEMPLATE.md`
- Plantillas de issues: `.github/ISSUE_TEMPLATE/`
