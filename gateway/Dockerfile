FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
RUN apk add --no-cache netcat-openbsd
COPY . .
EXPOSE 3000
CMD ["sh", "-c", "until nc -z product-db 3306; do echo 'Menunggu product-db...'; sleep 2; done; npm start"]