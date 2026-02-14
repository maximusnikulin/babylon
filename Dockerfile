FROM teddysun/xray:latest

RUN apk add --no-cache nodejs jq curl openssl bash

COPY scripts/ /app/scripts/
COPY .env.example /app/.env.example

RUN chmod +x /app/scripts/*.sh

ENTRYPOINT ["/app/scripts/entrypoint.sh"]
