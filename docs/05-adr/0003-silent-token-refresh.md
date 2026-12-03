# ADR 0003: Refresh Silencioso de Tokens vía Interceptores Axios

**Estado:** Aceptado  
**Fecha:** Octubre 2024

## 1. Contexto y Problema

AulaAlDía utiliza JWT (JSON Web Tokens) cortos para acceso y tokens largos para refresh. Cuando un access token expira, la API devuelve un código de error HTTP 401 (Unauthorized).

Teníamos que decidir cómo manejar esta expiración:
1. **Logout forzado**: Si da 401, echar al usuario. (Mala experiencia de usuario).
2. **Refresh predictivo**: Hacer un timeout en el frontend que refresque el token justo antes de que expire. (Propenso a fallos si las pestañas se suspenden o el reloj del cliente difiere del servidor).
3. **Refresh reactivo/silencioso**: Interceptar el 401, pausar la petición original, refrescar el token, y luego reintentar la petición original.

## 2. Decisión

Implementamos la opción 3: **Refresh reactivo/silencioso mediante interceptores de Axios** (`src/api/axios.js`).

1. Axios intercepta las respuestas `401` y busca el token de renovación de la sesión activa.
2. Al restaurar una sesión o recibir un `401`, el cliente solicita la renovación a `/api/v1/auth/token/refresh/`. Las llamadas con el mismo token comparten la solicitud que está en curso en la pestaña.
3. Al completar la renovación se conserva el token de acceso solo en memoria y se guarda el token de renovación nuevo que entrega la API. Las peticiones pendientes pueden reintentar una vez.
4. Si la sesión cambió mientras llegaba la respuesta, el cliente descarta el resultado de la sesión anterior.

## 3. Consecuencias

### Positivas
- **Experiencia de usuario fluida**: El usuario nunca se da cuenta de que su token expiró. Sus clics y peticiones siguen funcionando con una latencia ligeramente mayor mientras ocurre el refresh en background.
- **Renovación compartida en la pestaña:** la restauración de sesión y las peticiones que reciben `401` pueden usar la misma renovación en curso.
- **Robustez cross-tab**: El AuthContext escucha eventos del storage. Si una pestaña falla el refresh y desloguea al usuario, las demás pestañas lo detectan y también se desloguean.

### Negativas
- **Alcance de la coordinación:** la renovación en curso se comparte dentro de la pestaña. El almacenamiento de la sesión se sincroniza entre pestañas, pero las solicitudes en curso no.
- **Edge cases con el primer request fallido**: Si el backend está temporalmente caído durante el refresh, el usuario es deslogueado abruptamente, perdiendo cualquier progreso en formularios locales.

## 4. Prueba de regresión

Con el entorno de la [guía E2E](../04-quality/e2e-api-real.md), ejecutar `pnpm test:e2e e2e/session-reload.spec.js`. La prueba recarga dos veces la página de materias y confirma que se mantiene la misma sesión e institución.
