# The console as a container image, in two stages.
# The first builds it with the full Node.js image. The second runs it on an image that holds Node.js and nothing else:
# no shell, no package manager, and a user that is not root.

# The build runs on the processor of the machine doing the build, whatever processor the image is for.
# What it produces is JavaScript, so the same files serve amd64 and arm64.
FROM --platform=$BUILDPLATFORM docker.io/library/node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# Exactly the locked packages, and none of their install scripts.
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM gcr.io/distroless/nodejs24-debian13:nonroot
WORKDIR /app
COPY --from=build /app/.next/standalone ./
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
EXPOSE 3000
# The user "nonroot" of the base image, by number, so Kubernetes can see it is not root.
USER 65532:65532
# The base image starts node, so this is: node server.js
CMD ["server.js"]
