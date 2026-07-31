FROM node:20.19-alpine AS dist
WORKDIR /tmp/
RUN apk --no-cache add --virtual builds-deps build-base python3
COPY package.json yarn.lock tsconfig.json tsconfig.build.json ./
COPY src/ src/
ENV NODE_OPTIONS=--max_old_space_size=4096
RUN yarn
RUN yarn build

FROM node:20.19-alpine AS node_modules
WORKDIR /tmp/
RUN apk --no-cache add --virtual builds-deps build-base python3
COPY package.json yarn.lock ./
RUN yarn install --production

FROM node:20.19-alpine
WORKDIR /usr/local/wms-api
ENV PORT=4001
EXPOSE 4001
COPY --from=node_modules /tmp/node_modules ./node_modules
COPY --from=dist /tmp/dist ./dist
RUN mkdir /uploads
COPY src/assets ./dist/assets/
CMD exec node --max_old_space_size=4096 dist/main.js
