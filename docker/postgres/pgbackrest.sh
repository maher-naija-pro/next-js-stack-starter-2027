#!/bin/sh
# Entry point of the `backup` service (docker-compose.prod.yml).
#   schedule       daily backup at BACKUP_HOUR (UTC): full on Sunday, differential otherwise
#   backup [type]  run one backup now (full | diff | incr)
#   restore [...]  restore into the data volume; stop the `postgres` service first
#   info | check   inspect the repository
set -eu

STANZA=app
command="${1:-schedule}"
[ $# -gt 0 ] && shift

run() {
  pgbackrest --stanza="$STANZA" "$@"
}

case "$command" in
  schedule)
    until pg_isready -q -h /var/run/postgresql; do sleep 2; done
    run stanza-create
    # A new deployment is covered immediately instead of waiting for the next scheduled run.
    run info --output=json | grep -q '"backup":\[{' || run --type=full backup

    while true; do
      now=$(date -u +%s)
      target=$((now - now % 86400 + ${BACKUP_HOUR:-3} * 3600))
      [ "$target" -le "$now" ] && target=$((target + 86400))
      sleep $((target - now))
      type=diff
      [ "$(date -u +%u)" = 7 ] && type=full
      run --type="$type" backup || echo "pgBackRest: $type backup failed" >&2
    done
    ;;
  backup)
    run --type="${1:-diff}" backup
    ;;
  restore)
    if [ -S /var/run/postgresql/.s.PGSQL.5432 ] && pg_isready -q -h /var/run/postgresql; then
      echo 'Stop the postgres service before restoring.' >&2
      exit 1
    fi
    run --delta "$@" restore
    ;;
  info | check)
    run "$command"
    ;;
  *)
    echo "Unknown command: $command" >&2
    exit 64
    ;;
esac
