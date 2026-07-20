# Socket server

The HTTP `/emit` bridge is a server-to-server endpoint. It refuses to start unless `INTERNAL_EMIT_SECRET` is configured. Every caller must send the same value in the `x-internal-secret` header. The bridge also validates Mongo ObjectIds and accepts only the event names defined in `index.js`.

Configure the same long random secret in both `socketServer/.env` and the Next.js server environment (`rydex/.env`). Do not prefix it with `NEXT_PUBLIC_`; this secret must never be included in the browser bundle.
