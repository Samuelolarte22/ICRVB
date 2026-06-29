# Himnario Cristiano - IGLESIA BAUTISTA REFORMADA VIDA NUEVA

## Original problem statement
Página web para una iglesia cristiana con un PDF de cientos de himnos
(algunos con coros, otros sin). Necesidades:
- Modo presentación para proyectar a TV (letra gigante, fondo blanco,
  visible a ~40 m²).
- Auto-repetición del coro: estrofa 1 → coro → estrofa 2 → coro → ...
- Soporte para coros nombrados (Coro #1, #2, #3, Coro Final, Segundo Coro).
- Búsqueda basada en el índice (sección + número + título).
- Responsive (operador transmite desde celular/tablet).
- Letra legible, fondo blanco.
- Diseño visual inspirado en un Canva del usuario (slide de portada con
  fondo de iglesia + panel diagonal oscuro, slides de contenido en blanco
  con texto enorme negro centrado).

## User personas
- **Operador** (un miembro de la iglesia): usa la app desde su
  celular/tablet para buscar un himno y proyectarlo al TV.
- **Congregación**: ve el TV con letra gigante.

## Architecture
- **Backend** (`/app/backend/server.py`): FastAPI sirviendo
  `hymnal.json` (245 himnos, 15 secciones). Endpoints:
  - `GET /api/sections` → lista secciones con conteo
  - `GET /api/hymns?q=&section=` → búsqueda + filtro
  - `GET /api/hymns/{id}` → himno completo con bloques (estrofas/coros)
- **Frontend** (React + Tailwind):
  - `/` Home — buscador + chips de secciones + grilla de himnos
  - `/himno/:id` Detalle — bloques + previsualización del orden en
    presentación + botón "Proyectar"
  - `/presentar/:id` Modo presentación:
    - Portada estilo Canva (imagen de iglesia + panel oscuro diagonal con
      sección, ID, título y nombre de iglesia)
    - Slides de contenido (fondo blanco, texto enorme negro centrado,
      etiqueta inferior "ESTROFA N" o "CORO", nombre de iglesia al pie)
    - Modo "Pergamino" (himno completo con scroll)
    - Navegación: teclado (← → Esc Space PgUp/PgDn), zonas táctiles
      invisibles izquierda/derecha, botones flotantes discretos
- **Parser** (`/app/data/parse_hymnal.py`): extrae el PDF a JSON estructurado.

## Lógica de flujo de presentación
- Si hay **un solo coro** (Coro / Refrán / Estribillo) → se inyecta
  después de cada estrofa: e1 → coro → e2 → coro → ...
- Si hay **varios coros distintos** (Coro #1, #2, #3, Final, Segundo) →
  se mantiene el orden del PDF (cada uno tras su estrofa).
- Estrofas largas (>6 líneas) se dividen en chunks numerados
  (ej. "ESTROFA 1 · 1/2").

## Implemented
- Parser de PDF (245 himnos en 15 secciones).
- API REST para sections / hymns / hymn detail.
- Búsqueda con normalización de acentos.
- Home con chips de secciones y grilla.
- Detalle con previsualización del orden.
- Modo presentación con portada al estilo Canva + slides con letra gigante.
- Modo pergamino (scroll continuo).
- Navegación teclado + zonas táctiles + botones.
- Auto-split de estrofas largas para que quepan en TV.
- Responsive (Tailwind sm/md breakpoints).

## Backlog (P0/P1/P2)
- P1: Pre-cargar datos en `localStorage` para que funcione completamente
  offline tras la primera visita (PWA opcional).
- P1: Tema "nocturno" SOLO para la pantalla del operador (TV siempre
  blanca).
- P2: Marcadores/favoritos.
- P2: Crear "lista del servicio" (playlist de himnos).
- P2: Vista de impresión.
- P2: Letras grandes en detalle también (acordeón).

## Decisions
- Stack: React 19 + FastAPI + JSON estático (no requiere MongoDB).
- Tipografía: Cormorant Garamond (serif, para portada y letra de himno)
  + Work Sans (UI).
- Imagen de portada: foto libre de Unsplash de interior de iglesia.

## Next tasks
- Recoger feedback del usuario sobre la portada / fuentes / tamaños.
- Considerar PWA si el usuario lo necesita 100% offline.

## Update 2026-02-XX — Modo Editor

- Endpoint **PUT /api/hymns/{id}** (Pydantic validado): permite editar
  título y bloques (estrofas/coros) y persiste a `hymnal.json` con
  backup automático en `/app/backend/hymnal_backups/` (mantiene los
  últimos 20).
- Página **`/himno/:id/editar`** (HymnEditor.jsx):
  - Editar título.
  - Editar texto de cada bloque (textarea multilínea).
  - Agregar / eliminar / reordenar (subir, bajar) bloques.
  - Selector de etiqueta para coros (Coro / Coro #1-3 / Coro Final / 
    Segundo Coro / Refrán / Estribillo).
  - Cancelar / Guardar.
- Botón **"Editar"** añadido al header de la página de detalle.
- 32 backend tests pasan (14 nuevos para el PUT). Persistencia, backup,
  validación 422, lookup case-insensitive, UTF-8, índice de búsqueda
  refrescado tras edición — todo verificado.

## Iteration 3 (2026-06-29) — Scope change to full church site

### What changed
- App is no longer just a hymnal — it's now the **IBR Vida Nueva** site.
- Public pages: Landing (Hero, Quiénes somos, En qué creemos, Mapa, Footer), `/himnario`, `/articulos`, `/cursos`, `/sermones` (placeholder).
- Auth: **Emergent Google Login**. First user → admin (bootstrap). Subsequent users default to `role=user`.
- Admin panel `/dashboard`: edit Quiénes somos / En qué creemos / contacto / colores (paleta), CRUD de artículos, CRUD de cursos con invitaciones (acceso por email), edición del himnario (movida desde editor público), invitar/promover otros admins.
- Cursos requieren auth + email en `invited_emails` (admin ve todos).
- Sermones: módulo construido pero deshabilitado hasta que se configure YouTube API key.
- Paleta editable en tiempo real (CSS variables) — defaults azul `#2C82C9` del logo + blanco + grises.
- Logo `/logo.jpg` mostrado en el header y hero.

### Tests
- 30/30 backend tests pasan (auth gating, CRUD, invitaciones, paleta, persistencia).

### Open items
- YouTube API key pendiente del usuario → sermones se activarán entonces.
- Eventualmente integración con Moodle (Phase 3, no urgente).
- CORS: revisar `CORS_ORIGINS` para producción.

## Iteration 4 — Bookstore (Biblioteca)

- `/biblioteca` catálogo público con filtro por categoría (chips), grilla responsive de tarjetas con portada/título/autor/precio, botón "Agregar al carrito".
- `/biblioteca/:id` detalle con portada grande, descripción, precio destacado.
- `/carrito` carrito con qty +/-/eliminar, formulario de checkout (nombre, correo, teléfono, notas).
- POST /api/orders público: recalcula precios contra BD (anti-tampering), envía email a `libreriabvn@gmail.com` vía Resend (si `RESEND_API_KEY` configurada), persiste siempre la orden.
- Admin: `/dashboard/biblioteca` CRUD libros (subida de imagen como data URL hasta 2MB, categorías sugeridas + freeform), `/dashboard/pedidos` lista de órdenes con cambio de estado y badge si email falló.
- 29 tests backend pasan + 30 regression intactos = 59/59.

### Email del pedido
- Para activar envío real a libreriabvn@gmail.com: crear API key en <https://resend.com>, añadir `RESEND_API_KEY=...` (y opcionalmente `RESEND_FROM=...`) en `/app/backend/.env`, reiniciar backend.
- Mientras no esté configurado: los pedidos se guardan en BD y son visibles en `/dashboard/pedidos`; el cliente ve "te contactaremos a la brevedad".
