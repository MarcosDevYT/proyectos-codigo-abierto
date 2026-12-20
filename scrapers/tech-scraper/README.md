# tech-scraper

Comparador de precios de hardware entre tiendas argentinas (Compragamer,
Venex, Maximus, Mexx, Gaming City, Katech, CompuGarden y XT-PC).

| Carpeta | Qué es |
|---|---|
| [`api/`](api/) | API en Bun + Hono: búsqueda, comparación por link, historial de precios. Ver su README. |
| [`web/`](web/) | Frontend en Vite + React: buscador, comparación, modal de detalle e historial. |

Deploy: `render.yaml` en la raíz (Render Blueprint). Los pasos están en
[`api/README.md`](api/README.md#deploy-en-render).
