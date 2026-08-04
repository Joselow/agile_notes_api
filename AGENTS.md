# notes_api

API REST para la gestión de notas, con autenticación por token Bearer (JWT) para
frontend y tokens de larga duración para integraciones máquina-a-máquina (webhooks,
n8n, Node-RED).

## Stack principal

- **Runtime:** Node.js (ESM, `"type": "module"`)
- **Lenguaje:** TypeScript 5 (`strict`, `module: nodenext`, target ES2022)
- **Framework HTTP:** Express 4
- **Base de datos:** PostgreSQL (driver `pg`)
- **ORM / migraciones:** Drizzle ORM + Drizzle Kit
- **Autenticación:** JWT (`jsonwebtoken`) + hashing con `bcryptjs`
- **Seguridad / middleware:** Helmet, CORS, cookie-parser, express-rate-limit
- **IDs:** UUID v7 (`uuidv7`)
- **Logging:** Morgan
- **Config:** dotenv
- **Tooling dev:** tsx (dev/watch), tsc (build), esbuild

## Scripts

| Script | Descripción |
| --- | --- |
| `npm run dev` | Servidor en modo watch con `tsx` (`src/index.ts`) |
| `npm run build` | Compila TypeScript a `dist/` con `tsc` |
| `npm start` | Ejecuta el build de producción (`dist/index.js`) |
| `npm run db:generate` | Genera migraciones Drizzle desde los schemas |
| `npm run db:migrate` | Aplica migraciones (dev) |
| `npm run db:migrate:prod` | Aplica migraciones en producción (`dist/database/migrate.js`) |
| `npm run db:push` | Sincroniza el schema directamente con la DB |
| `npm run db:studio` | Abre Drizzle Studio |

## Estructura de carpetas

```
notes_api/
├── drizzle.config.ts          # Config de Drizzle Kit (schema, dialect, credenciales)
├── tsconfig.json              # rootDir: src/ → outDir: dist/
├── package.json
├── .env.example
└── src/
    ├── index.ts               # Punto de entrada: app Express, middlewares, arranque
    ├── constants/             # Valores fijos del dominio
    │   ├── noteCategory.ts    # ['Task','Aprendizaje','Apunte']
    │   └── noteType.ts
    ├── controllers/           # Capa HTTP: parsean request y delegan al servicio
    │   └── noteController.ts
    ├── services/              # Lógica de negocio
    │   ├── noteService.ts
    │   └── userService.ts
    ├── routes/                # Definición de rutas Express
    │   ├── index.ts
    │   └── auth.ts
    ├── middleware/            # Middlewares transversales
    │   ├── auth.ts            # Verificación de JWT / Bearer
    │   ├── errorHandler.ts    # Manejo centralizado de errores
    │   ├── nodFound.ts        # Handler 404
    │   └── rateLimiter.ts
    ├── database/
    │   ├── index.ts           # Conexión (pool pg + Drizzle)
    │   ├── migrate.ts         # Runner de migraciones para producción
    │   ├── schemes/           # Definición de tablas Drizzle
    │   │   ├── commons.ts
    │   │   ├── note.ts
    │   │   └── user.ts
    │   └── drizzle/           # Migraciones SQL generadas + snapshots (meta/)
    ├── errors/                # Errores tipados (extienden BaseError)
    │   ├── BaseError.ts
    │   ├── BadRequestError400.ts
    │   ├── InvalidCredentials401.ts
    │   ├── NotFoundError404.ts
    │   ├── ManyRequestError429.ts
    │   └── InternalServerError505.ts
    ├── helpers/               # Utilidades de dominio
    │   ├── noteCategory.ts
    │   └── noteOrigin.ts
    ├── interfaces/
    │   └── declarations.d.ts  # Extensiones de tipos (ej. Express Request)
    └── utils/                 # Utilidades genéricas
        ├── catchErrors.ts     # Wrapper async para controllers
        ├── jwt.ts             # Firma / verificación de tokens
        ├── responses.ts       # Formato estándar de respuestas
        └── uuidv7.ts
```

## Flujo de una request

`routes/` → `middleware/` (auth, rate limit) → `controllers/` → `services/` →
`database/` (Drizzle), con errores tipados en `errors/` capturados por
`middleware/errorHandler.ts`.

## Despliegue

En desarrollo se trabaja con `ts`/`tsx`. Para producción se compila a `dist/` y se
sube solo ese artefacto; las migraciones se aplican con `db:migrate:prod`
(`dist/database/migrate.js`). La API se despliega en un subdominio separado.
