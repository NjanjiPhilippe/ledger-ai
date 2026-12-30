#!/bin/sh
# A PostgreSQL for the backend tests of one Jenkins build (Jenkinsfile, "Backend" stage). Run it from the workspace:
#   sh jenkins/test-postgres.sh start   prints the JDBC URL once the database accepts connections
#   sh jenkins/test-postgres.sh stop    removes the container and its data
# New for every build on purpose: two branches with different migrations would break each other's shared database.
set -eu

CID_FILE=backend/target/test-postgres.cid

stop() {
  if [ -s "$CID_FILE" ]; then
    docker rm -f -v "$(cat "$CID_FILE")" >/dev/null || true
  fi
  rm -f "$CID_FILE"
}

start() {
  stop # what a build killed half-way may have left
  mkdir -p "$(dirname "$CID_FILE")"

  # Jenkins runs in a container and drives the host's Docker, so a published port would be on the host's localhost,
  # not on its own. The database joins Jenkins' network instead: they share localhost, and nothing is published.
  # One port per executor, because two builds may run at the same time.
  port=$((15432 + ${EXECUTOR_NUMBER:-0}))
  docker run -d --cidfile "$CID_FILE" --network "container:$(hostname)" \
    -e PGPORT="$port" -e POSTGRES_DB=ledgerai_test -e POSTGRES_USER=ledgerai -e POSTGRES_PASSWORD=ledgerai \
    postgres:16-alpine >/dev/null
  cid=$(cat "$CID_FILE")

  # Over TCP: while it initializes, the image runs a temporary server that only listens on its Unix socket.
  attempts=0
  until docker exec "$cid" pg_isready -q -h localhost -U ledgerai -d ledgerai_test; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 60 ]; then
      echo "PostgreSQL did not start:" >&2
      docker logs "$cid" >&2
      exit 1
    fi
    sleep 1
  done
  echo "jdbc:postgresql://localhost:$port/ledgerai_test"
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  *) echo "usage: $0 start|stop" >&2; exit 2 ;;
esac
