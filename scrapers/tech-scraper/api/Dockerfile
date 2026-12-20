# Imagen chica: no hay navegador headless (todas las tiendas se leen con
# fetch), así que alcanza con Bun. Versión fijada igual que la de desarrollo
# para que un cambio de Bun no rompa el build sin tocar el repo.
FROM oven/bun:1.3.13-slim

WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080

# Primero sólo los manifiestos: mientras no cambien, Docker reutiliza la capa
# de dependencias y el build tarda segundos.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY tsconfig.json ./
COPY src ./src

EXPOSE 8080

# Bun corre TypeScript directo: no hay paso de build.
CMD ["bun", "src/index.ts"]
