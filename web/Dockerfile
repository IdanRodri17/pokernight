FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 3000

# Dev server, bound to all interfaces so it's reachable from the host.
CMD ["npx", "next", "dev", "-H", "0.0.0.0", "-p", "3000"]
