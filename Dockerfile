FROM node:20-alpine
WORKDIR /app
COPY . .
ENV HOST=0.0.0.0 TRUST_PROXY=1
EXPOSE 3000
CMD ["node", "server.js"]
