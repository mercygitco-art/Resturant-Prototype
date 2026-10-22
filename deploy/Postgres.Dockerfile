FROM postgres:18-alpine
RUN mkdir -p /backups && chown postgres:postgres /backups
