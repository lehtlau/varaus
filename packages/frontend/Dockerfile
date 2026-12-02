# Build: podman build -t varaus-frontend packages/frontend
FROM docker.io/library/node:24-alpine AS build
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# Same yarn as the nix devShell (yarn-berry_3).
RUN corepack enable && corepack prepare yarn@3.8.7 --activate
COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn install --immutable
COPY . .
RUN yarn build

FROM docker.io/library/nginx:1.29-alpine
# The nginx image runs envsubst on templates at startup (only for defined vars).
ENV BACKEND_URL=http://varaus-backend:8080
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
