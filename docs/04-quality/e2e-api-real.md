# Prueba de navegador contra la API real (P2b)

Los escenarios usan el build de producción en Chromium. Comprueban el rechazo de credenciales incorrectas, el ingreso al panel de administración o a la ruta protegida solicitada, y que esa ruta vuelve a quedar cerrada al salir. Dos contextos separados verifican que cada institución ve su listado de materias y que el mismo detalle devuelve `404` para la institución ajena y `200` para su dueña. No se simula la API ni se inyectan tokens.

1. Preparar el backend PostgreSQL de P2a con sus datos sintéticos (ver `docs/ci-postgresql.md` en el backend). Registrar los SHA de ambos repositorios. No apuntar a producción.
2. En la sesión del frontend, definir `VITE_API_BASE_URL=http://127.0.0.1:8010`, `AULA_E2E_MANIFEST` y `AULA_E2E_PASSWORD` con los valores de esa ejecución. Elegir un `AULA_E2E_PREVIEW_PORT` libre si 4173 está ocupado.
3. Ejecutar:

   ```powershell
   pnpm install --frozen-lockfile
   pnpm exec playwright install chromium
   pnpm build
   pnpm test:e2e
   ```

Playwright arranca y cierra Vite Preview. Al terminar, detener los recursos desechables del backend. No subir credenciales, trazas ni manifiestos como artefactos. El workflow manual del backend privado ejecuta el SHA del frontend que se indique en `FRONTEND_SHA`.

**Hallazgo independiente:** durante el primer ensayo, el login y el listado de A respondieron `200`, pero una recarga posterior perdió la sesión tras respuestas `401` de renovación y no llegó a solicitar el detalle. El escenario de aislamiento entra a ese enlace protegido por el formulario y abre el detalle propio desde el listado; no verifica que la sesión sobreviva a recargas rápidas. No se cambió la lógica de sesión.
