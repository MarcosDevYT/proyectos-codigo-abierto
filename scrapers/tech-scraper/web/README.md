# tech-scraper web

Frontend del comparador: Vite + React 19 + Tailwind 4 + componentes shadcn +
TanStack Query. Diseño basado en LiftFreelance: tipografía Satoshi, verde
`#62F22B` (principal) + celeste `#84B4FF`, botones píldora, cards
`rounded-3xl`, tema oscuro por defecto. La home tiene de fondo los rayos de luz
de React Bits (`LightRays`, WebGL2, portado a TypeScript en
`src/components/light-rays.tsx`): siguen al mouse, se pausan fuera de pantalla
y en modo claro usan su variante para fondos claros. A todo el ancho del navegador; las grillas usan container
queries (1 columna en celular, hasta 6 en monitores anchos).

```bash
bun install
cp .env.example .env.local   # VITE_API_URL apunta a la API
bun run dev                  # http://localhost:5173
```

## Pantallas

| Ruta | Qué muestra |
|---|---|
| `/` | Buscador único (link → compara, texto → busca), últimas consultas y tiendas con su estado de la última hora (funcionando, con errores, en pausa) |
| `/buscar?q=` | Las dos cards destacadas (mejor precio / recomendada) y todos los resultados |
| `/comparar?url=` | El producto pegado, ahorro, destacados, mismo producto en otras tiendas y alternativas |
| `/historial` | Búsquedas guardadas con tendencia de precio, refrescar, borrar y gráfico |

En búsqueda y comparación hay **filtros** (barra lateral en escritorio, hoja
desde abajo en celular): rango de precio, tiendas a excluir (se recuerdan
entre visitas), categoría (sólo si hay más de una), marca, sólo con stock, cuotas sin interés, ocultar usados y
combos, y orden. Se aplican en el navegador sobre los resultados y los
destacados se recalculan con lo filtrado.

Click en cualquier producto abre el modal con cuotas por medio de pago, envío,
confianza de la tienda, riesgo según cómo pagues y la evolución del precio.

## Variables

| Variable | Para qué |
|---|---|
| `VITE_API_URL` | URL de tech-scraper-api |
| `VITE_API_KEY` | El `API_KEY` de la API, si está activo. Queda visible en el bundle |

Deploy: sitio estático en Render, definido en el `render.yaml` de la raíz.
Acordate de sumar la URL del front a `ALLOWED_ORIGINS` de la API.
