# Blood Drop, with the programs it starts: a converter for Kobo, one for Kindle, and Cloudflare's tunnel.

# Everything in Blood is built on the machine's own processor: the compiler doesn't run on an
# imitated Intel one.
FROM --platform=$BUILDPLATFORM debian:trixie-slim AS blood
ARG BLOOD_VERSION=0.0.23
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git clang lld libc6-dev && rm -rf /var/lib/apt/lists/*
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) arch=x86_64 sum=22bc7b4896607dfc0d69dab91db54416b94367b81646e77d12054f682866ec9a ;; \
      arm64) arch=arm64 sum=d91624e00ac7560d213b17b6e0e44bd147710971a15a4fbd6985bf6efb506d7e ;; \
    esac; \
    curl -fsSL -o /tmp/blood.tar.gz "https://github.com/anomalyco/blood/releases/download/v${BLOOD_VERSION}/blood-${BLOOD_VERSION}-linux-${arch}.tar.gz"; \
    echo "$sum  /tmp/blood.tar.gz" | sha256sum -c -; \
    mkdir /opt/blood; tar xzf /tmp/blood.tar.gz -C /opt/blood; rm /tmp/blood.tar.gz
# For any processor of its kind, not only the one that builds.
ENV PATH=/opt/blood:$PATH BLOOD_CC=clang BLOOD_CPU=generic
WORKDIR /src
COPY workspace.blood package.lock ./
COPY shared shared
COPY server server
COPY web web
COPY scripts/build-web.sh scripts/
RUN blood pkg fetch

FROM blood AS page
RUN scripts/build-web.sh

FROM blood AS server
ARG TARGETARCH
RUN set -eu; mkdir dist; \
    case "$TARGETARCH" in amd64) target=x86_64-unknown-linux-gnu ;; arm64) target=aarch64-unknown-linux-gnu ;; esac; \
    if [ "$(dpkg --print-architecture)" != "$TARGETARCH" ]; then \
      dpkg --add-architecture "$TARGETARCH"; apt-get update; \
      apt-get install -y --no-install-recommends "libc6-dev:$TARGETARCH" "libgcc-14-dev:$TARGETARCH"; \
      set -- --target "$target"; \
    fi; \
    blood build server "$@" -o dist/blood-drop

FROM debian:trixie-slim AS kepubify
ARG KEPUBIFY_VERSION=v5.1.0
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) arch=64bit sum=d66472624f07902b06cbf5ea6d92f23901171010586574ff11a58ba0436a0337 ;; \
      arm64) arch=arm64 sum=00d160e8601864c61bf8a951529790ad67adcc60fecf3cb3953fd004f33eafd2 ;; \
    esac; \
    curl -fsSL -o /kepubify "https://github.com/pgaskin/kepubify/releases/download/${KEPUBIFY_VERSION}/kepubify-linux-${arch}"; \
    echo "$sum  /kepubify" | sha256sum -c -; chmod 755 /kepubify

FROM debian:trixie-slim AS cloudflared
ARG CLOUDFLARED_VERSION=2026.12.2
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) arch=amd64 sum=758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2 ;; \
      arm64) arch=arm64 sum=4dcab96c353485a9b7f3919c2762f2875560553469460c821a696b6f16e2d947 ;; \
    esac; \
    curl -fsSL -o /cloudflared "https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_VERSION}/cloudflared-linux-${arch}"; \
    echo "$sum  /cloudflared" | sha256sum -c -; chmod 755 /cloudflared; \
    curl -fsSL -o /cloudflared.LICENSE "https://raw.githubusercontent.com/cloudflare/cloudflared/${CLOUDFLARED_VERSION}/LICENSE"

# There is no Linux arm64 download, so it is built from its pinned source.
FROM rust:1-alpine AS kindling
ARG KINDLING_VERSION=0.46.4
RUN apk add --no-cache musl-dev && CARGO_PROFILE_RELEASE_STRIP=true cargo install kindling-mobi --version "${KINDLING_VERSION}" --locked

FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 1000 --no-create-home --shell /usr/sbin/nologin drop && install -d -o 1000 -g 1000 /data
COPY --from=kepubify /kepubify /usr/local/bin/kepubify
COPY --from=kindling /usr/local/cargo/bin/kindling-cli /usr/local/bin/kindling-cli
COPY --from=cloudflared /cloudflared /usr/local/bin/cloudflared
COPY --from=cloudflared /cloudflared.LICENSE /usr/share/doc/cloudflared/LICENSE
COPY --from=page /src/dist/web /app/web
COPY --from=server /src/dist/blood-drop /app/blood-drop
COPY THIRD-PARTY.md /app/
ENV DATA_DIR=/data WEB_DIR=/app/web PORT=3002
USER 1000:1000
VOLUME /data
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD curl -fsS "http://127.0.0.1:${PORT}/health" || exit 1
CMD ["/app/blood-drop"]
