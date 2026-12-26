# ============================================================================
# Java Academy — Lightweight Docker Image (Railway / Docker hosts)
# Inclut : Node.js 22 + OpenJDK 17 (javac/java multi-fichiers + /api/reviews)
# ============================================================================
FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PORT=8080 \
    HOST=0.0.0.0 \
    CORS_ORIGINS=https://soufianeech.github.io

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    openjdk-17-jdk-headless \
  && rm -rf /var/lib/apt/lists/*

RUN useradd -m user
WORKDIR /app

COPY --chown=user:user package.json server.js projects.json index.html java.html base-de-donnees.html reviews.html ./
COPY --chown=user:user server ./server
COPY --chown=user:user css ./css
COPY --chown=user:user js ./js
COPY --chown=user:user data ./data
COPY --chown=user:user assets ./assets
COPY --chown=user:user vendor ./vendor

RUN mkdir -p /app/.data && chown -R user:user /app/.data

USER user
EXPOSE 8080

CMD ["node", "server.js"]
