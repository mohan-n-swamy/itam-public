# The application image. PATH-TO-PRODUCTION.md item 2.2.
#
# Two stages, because the build needs the whole toolchain and the runtime needs none of
# it: vite, typescript and every devDependency stay in the builder.
#
# What the runtime stage carries is exactly what src/http/static-site.ts reaches for --
# the server build, the front-end bundle, and the vendored _ds tree and brand assets it
# mounts at /_ds/ and /assets/. Not the 84 masters, not the pack: those are how the
# screens are GRADED, and grading happens on a laptop before a push, never in the image.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
COPY web ./web
COPY specs/001-itam-phase1/design/_ds ./specs/001-itam-phase1/design/_ds
COPY specs/001-itam-phase1/design/assets ./specs/001-itam-phase1/design/assets
RUN npm run build && npm run build:web

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY ops/itam-app/import-workbook.mjs ./ops/itam-app/import-workbook.mjs
COPY ops/itam-app/confirm-uploaded-custody.mjs ./ops/itam-app/confirm-uploaded-custody.mjs
COPY --from=build /app/web/dist ./web/dist
COPY --from=build /app/specs/001-itam-phase1/design/_ds ./specs/001-itam-phase1/design/_ds
COPY --from=build /app/specs/001-itam-phase1/design/assets ./specs/001-itam-phase1/design/assets

# The commit this image was built from. /healthz reports it, so the running process names
# itself and "deployed" stops being a claim about someone's git checkout.
ARG GIT_SHA
ENV GIT_SHA=$GIT_SHA

# 0.0.0.0 INSIDE the container only. The exposure decision lives in the compose file,
# which publishes to 127.0.0.1 on the host. See the comment in src/main.ts.
ENV HOST=0.0.0.0
ENV PORT=3000
EXPOSE 3000
CMD ["node", "dist/main.js"]
