FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json jest.config.js ./
COPY config ./config
COPY migrations ./migrations
COPY seeders ./seeders
COPY src ./src
COPY mocks ./mocks
COPY tests ./tests

RUN npm run build

EXPOSE 3000 4002

CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && npm start"]
