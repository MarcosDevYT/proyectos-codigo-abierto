# tech-scraper-api

API (Bun + Hono) que compara precios de hardware entre tiendas argentinas.
Sin navegador headless: todas las tiendas activas se leen con `fetch`.

## Uso

```bash
bun install
cp .env.example .env
bun run dev        # http://localhost:8080
```

## Endpoints

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/health` | Ping para el keep-alive de Render |
| GET | `/stores` | Perfil de confianza de cada tienda, pausa activa y riesgo por medio de pago |
| GET | `/stores/health` | Salud de cada tienda en la última hora: pedidos, % de éxito, latencia p50/p95, último error y estado (`ok`, `degraded`, `down`, `idle`, `paused`) |
| POST | `/stores/:id/resume` | Levanta a mano la pausa automática de una tienda |
| GET | `/search?q=rtx 5060` | Busca en todas las tiendas. Opcionales: `stores=compragamer,venex`, `minRelevance=0.6` |
| GET | `/offers/detail?url=<link>` | Detalle de un producto (cuotas, envío, garantía, stock) para el modal |
| POST | `/compare` `{ "url": "<link>" }` | El flujo principal: busca el producto del link en todas las tiendas (también `GET /compare?url=`) |

### `/compare`

1. Detecta la tienda por el dominio y lee la ficha.
2. `services/specs.ts` saca del título categoría, fabricante, chip/modelo,
   memoria, tamaño, Hz y códigos, y arma una búsqueda amplia ("rtx 5060").
3. `services/matcher.ts` clasifica cada resultado: `same` (mismo producto),
   `variant` (mismo chip/modelo, otra versión o fabricante) o `different`.
   Combos y PCs armadas nunca son "same", aunque compartan SKU.
4. Lo que las reglas no resuelven (`ambiguous`) va a la IA de NVIDIA en una
   sola llamada (`services/ai.ts`). Si la IA no está o falla, el ambiguo
   cuenta como variante: nunca se promete "mismo producto" sin certeza.
5. Devuelve `same`, `variants`, `highlights.bestPrice`,
   `highlights.recommended`, `highlights.savings` (ahorro contra el link) y
   `highlights.cheapestVariant`.

Los resultados se cachean 10 minutos por URL, salvo los que salieron sin IA.

`/search` devuelve `offers` ordenadas (con stock primero, después por precio),
`highlights.bestPrice` y `highlights.recommended` para las dos cards
destacadas, y `stores` con el estado de cada tienda (si una falla, el resto
responde igual).

### Historial

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/history?limit=20` | Últimas búsquedas y comparaciones, con el mejor precio actual, el anterior y el más bajo visto |
| GET | `/history/:id` | Una búsqueda con sus últimas 60 ejecuciones (curva del mejor precio) |
| POST | `/history/:id/refresh` | La vuelve a correr ahora |
| DELETE | `/history/:id` | La borra del historial |
| GET | `/offers/history?id=compragamer:18426` | Precio de una oferta en el tiempo |

Cada `/search` (sin filtro de tiendas) y cada `/compare` queda guardado. Las
respuestas traen `historyId` y, en cada oferta, `priceChange` si el precio
cambió desde la última vez que la vimos (`diffPct` negativo = bajó).

Un cron revisa cada 15 minutos y vuelve a correr las búsquedas que no
corrieron en `REFRESH_INTERVAL_HOURS` (6 h por defecto) y que alguien pidió
en los últimos `REFRESH_MAX_IDLE_DAYS` (14 días). Los precios se guardan sólo
cuando cambian, o una vez por día.

### Pausa automática por tienda

Si una tienda responde **403** (bloqueo) o **429** (demasiados pedidos), se
deja de consultar por un rato (`services/store-guard.ts`), en vez de
insistir en cada búsqueda y en cada pasada del cron:

| Respuesta | Pausa (bloqueos seguidos) |
|---|---|
| 429 | Respeta `Retry-After`; si no, 1 → 5 → 15 → 60 → 360 min |
| 403 | 6 h → 12 h → 24 h |
| 5xx, timeout | No pausa: es pasajero |

Al vencer la pausa pasa **un** pedido de prueba: si responde bien se levanta,
si vuelve a bloquear se pausa más largo. Lo que ya estaba en caché se sigue
sirviendo. El estado se guarda en la tabla `store_pauses`, así que sobrevive
a los reinicios de Render. Una tienda pausada aparece en `stores[].paused`
de cada búsqueda y en `GET /stores`; `POST /stores/:id/resume` la levanta a
mano.

### Ritmo de pedidos y reintentos

Todo pedido a una tienda pasa por `core/limiter.ts`: como mucho **4 pedidos
simultáneos por dominio** y **150 ms** entre el inicio de dos (Maximus: 3 y
200 ms). El resto espera en cola, así el cron, varios usuarios y una
comparación no se suman en ráfaga contra la misma tienda.

`core/http.ts` reintenta sólo lo pasajero (5xx y errores de red) con backoff
exponencial con jitter (0,5 s, 1 s, 2 s… con variación aleatoria). Un 503
con `Retry-After` corto (≤ 5 s) se espera; si es más largo no se reintenta.
Los 4xx (403, 404, 429) nunca se reintentan: los 403/429 los maneja la
pausa automática.

### Métricas

`services/store-metrics.ts` guarda en memoria la última hora de cada tienda
(éxitos, errores, omitidos por pausa y latencia) y `GET /stores/health` lo
expone junto con el estado de las colas por dominio. Se reinicia con el
proceso.

### Consistencia de datos

`core/normalize.ts#sanitizeOffer` revisa cada oferta antes del ranking:
precios inválidos pasan a `null`, un "precio anterior" que no es mayor al
actual se descarta (y con él el % de descuento), y un precio contado mayor
al de lista queda marcado. Los problemas van en `dataIssues` y los graves
marcan la oferta como `priceSuspect` (no entra en los destacados). Cada
oferta trae además `category` (placa de video, procesador, monitor,
motherboard, fuente…), calculada del título.

Una tienda que falla no "borra" sus productos: simplemente no aporta
resultados ni precios a esa ejecución del historial.

## Deploy en Render

1. **Base en Turso** (el disco del plan free de Render se borra en cada deploy):
   ```bash
   turso db create tech-scraper
   turso db show tech-scraper --url
   turso db tokens create tech-scraper
   ```
2. En Render: *New → Blueprint* apuntando al repo. Render lee el
   `render.yaml` de la raíz, que construye la imagen desde `api/` y sólo
   redeploya cuando cambia algo en `api/`.
3. **Cargar en el dashboard** las variables `sync: false`:
   `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `NVIDIA_API_KEY`, `ALLOWED_ORIGINS`.
   `API_KEY` la genera Render; el front la manda en el header `x-api-key`.
4. Render define `RENDER_EXTERNAL_URL` solo: eso activa el keep-alive (ping
   a `/health` cada 10 minutos) para que el servicio free no se duerma y el
   cron siga corriendo.

La imagen (`Dockerfile`) es `oven/bun` sin navegador: liviana para los 512 MB
del plan free.

## Tiendas

| Tienda | Estado | Cómo se lee |
|---|---|---|
| Compragamer | Activa | Catálogo completo en JSON público (`static.compragamer.com/productos`), cuotas desde `forma_pagos_recargo_v2` |
| Venex | Activa | Categorías en HTML. Su buscador no se usa porque el robots.txt prohíbe `/resultado-busqueda.htm` |
| Maximus | Activa | PageMethod ASP.NET (`wfmWebSite2.aspx/wsNRW_Script`) con la cookie de sesión del sitio. El listado tiene precios erróneos: el precio sale siempre de la ficha (`GetItemDetail_V6`) |
| Mexx | Activa | HTML: `/buscar/?p=` y ficha. Mejor precio = efectivo/débito/crédito 1 pago. Confianza con penalización por reclamos públicos (TuQuejaSuma: 35% resueltos) |
| Gaming City | Activa | HTML: `busqueda_avanzada.php`. Su robots.txt prohíbe `detalle.php?`; se usan las fichas `--det--` |
| Katech | Activa | WooCommerce Store API pública (`/wp-json/wc/store/v1/products`). Un solo precio, va como lista |
| CompuGarden | Activa | Búsqueda por la lista para buscadores (`ul.cgf-seo`); ficha en HTML |
| XT-PC | Activa | HTML: `/cat/search/<texto>`. El 2do precio del listado es ×1,10 ficticio; el de lista sale de la ficha |

## Estructura

```
src/
  core/       tipos, cliente HTTP + límite por dominio, caché TTL, texto/relevancia, normalización
  stores/     un adaptador por tienda + perfiles de confianza
  services/   búsqueda y ranking, comparación, pausa y métricas por tienda, historial, keep-alive
  app.ts      rutas Hono (CORS, API key opcional)
  index.ts    entrada Bun
```

## Relevancia

`core/text.ts#relevance` compara la búsqueda contra el título token a token.
Los números son obligatorios ("5600" no matchea "5600MHz", "ryzen 5" no
matchea "DDR5"), las variantes ("4060 Ti") y los combos/kits bajan el
puntaje, y los usados/outlet no compiten por los destacados.
