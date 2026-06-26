FROM node:22-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json* ./
COPY server/package.json server/package-lock.json* ./server/
COPY client/package.json client/package-lock.json* ./client/

RUN npm install
RUN npm --prefix server install
RUN npm --prefix client install

FROM deps AS build
WORKDIR /app
COPY . .
RUN npm --prefix client run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4781
ENV DATABASE_PATH=/app/data/cookbook.sqlite
ENV UPLOAD_DIR=/app/uploads

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/server ./server
COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/node_modules ./server/node_modules

RUN mkdir -p /app/data /app/uploads
VOLUME ["/app/data", "/app/uploads"]
EXPOSE 4781

CMD ["npm", "start"]
