# 🗂️ notes_api

> Backend de **Notes Record**: tu espacio central para capturar ideas, tareas y aprendizajes desde donde quieras.

API REST pensada para el día a día: recibe notas de la app web o de integraciones externas (WhatsApp), las organiza por categoría y las guarda de forma segura en PostgreSQL.

---

## ✨ Qué aporta

- 📥 **Entrada multicanal** — App web (JWT) e integraciones externas (API key).
- 🏷️ **Categorías inteligentes** — Tareas, frases, por estudiar, aprendizajes, Idea Millonaria (`million-dollar-idea`) y apuntes; el token antes de `:` se busca en el mapa de prefijos (`IM:`, `T:`, `F:`, `E:`, `A:`).
- 🔐 **Auth dual** — JWT para la SPA; API key para bots y servicios externos.
- 🎙️ **Texto y audio** — Notas escritas o enlaces de voz en un mismo modelo.
- ✅ **Tareas con estado** — Completadas solo cuando la categoría es `task`.
- 🛡️ **Listo para producción** — Helmet, rate limiting, errores tipados y capas separadas (routes → controllers → services).

---

## 🧱 Stack

| Capa | Tecnología |
|------|------------|
| Runtime | Node.js + TypeScript |
| Framework | Express |
| Base de datos | PostgreSQL |
| ORM | Drizzle |
| Auth | JWT + bcrypt |
| Seguridad | Helmet, rate limit |

---

## 🚀 Inicio rápido

```bash
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm dev
```

Variables clave en `.env`: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `DEFAULT_USER_ID`.

| Comando | Descripción |
|---------|-------------|
| `pnpm dev` | Servidor en modo desarrollo |
| `pnpm build` | Compila a `dist/` |
| `pnpm start` | Ejecuta build de producción |
| `pnpm db:studio` | UI de Drizzle para explorar la DB |

---

## 🔗 Relacionado

Frontend compañero: **[notes_list](../notes_list)** — SPA Vue 3 para consultar y editar las notas.