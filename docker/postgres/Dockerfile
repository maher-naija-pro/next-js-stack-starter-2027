# syntax=docker/dockerfile:1
# PostgreSQL 18 + pgvector (semantic search) + pgBackRest (backups).
# Stays on the official Alpine image: moving an existing volume to a Debian image would change
# both the `postgres` uid and the libc collations, which can corrupt text indexes.

FROM postgres:18.4-alpine AS pgvector
ARG PGVECTOR_VERSION=0.8.3
ARG PGVECTOR_SHA256=dc080c511a6354a1628eb19f9bc8e77ce880dde16c889744a6814c8c0006e36c
RUN apk add --no-cache gcc make musl-dev \
  && wget -qO /tmp/pgvector.tar.gz "https://github.com/pgvector/pgvector/archive/refs/tags/v${PGVECTOR_VERSION}.tar.gz" \
  && echo "${PGVECTOR_SHA256}  /tmp/pgvector.tar.gz" | sha256sum -c - \
  && mkdir /tmp/pgvector \
  && tar -xzf /tmp/pgvector.tar.gz -C /tmp/pgvector --strip-components=1 \
  && make -C /tmp/pgvector OPTFLAGS="" with_llvm=no \
  && make -C /tmp/pgvector with_llvm=no DESTDIR=/out install
# OPTFLAGS="" drops -march=native, so the image also runs on CPUs other than the build machine's.

FROM postgres:18.4-alpine
RUN apk add --no-cache pgbackrest \
  && install -d -o postgres -g postgres -m 750 /var/lib/pgbackrest
COPY --from=pgvector /out/ /
COPY pgbackrest.conf /etc/pgbackrest/pgbackrest.conf
COPY --chmod=755 pgbackrest.sh /usr/local/bin/pgbackrest.sh
