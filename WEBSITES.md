# ESSPROUT Websites & Services

A reference guide for all web applications and API services in the `essprout-platform` monorepo.

## Overview

| Website / Service | Package Name | Directory | Port | Local URL | LAN / Host Access |
| --- | --- | --- | --- | --- | --- |
| **Candidate Portal** | `@essprout/web-candidate` | `candidate/` | `3000` | http://localhost:3000 | Enabled (`host: true` in `vite.config.ts`) |
| **Employer Portal** | `@essprout/web-employer` | `employer/` | `3001` | http://localhost:3001 | Localhost only (add `host: true` or pass `--host` for LAN) |
| **Super Admin Portal** | `@essprout/web-super-admin` | `super-admin/` | `3003` | http://localhost:3003 | Localhost only (add `host: true` or pass `--host` for LAN) |
| **Backend API** | `@essprout/api` | `backend/` | `5000` | http://localhost:5000 | — |

### Useful API Endpoints
- **Health Check:** http://localhost:5000/health
- **API Docs (OpenAPI):** http://localhost:5000/api/v1/docs

---

## Starting All Services

### Using `start.bat` (Windows)
Run from the project root to launch the backend and all three web portals in separate windows:
```bat
start.bat
```

### Using npm / pnpm (Individual Services)
```bash
# Backend API
npm run dev -w @essprout/api

# Candidate Portal (port 3000)
npm run dev -w @essprout/web-candidate

# Employer Portal (port 3001)
npm run dev -w @essprout/web-employer

# Super Admin Portal (port 3003)
npm run dev -w @essprout/web-super-admin
```

### Using Turborepo (All at Once)
```bash
pnpm dev
```

---

## Network Access Notes

To access a Vite app from another device on the same Wi-Fi/LAN:
1. Run Vite with the `--host` flag, or add `host: true` inside `server` in the app's `vite.config.ts`:
   ```ts
   server: { port: 3001, host: true }
   ```
2. Open `http://<YOUR-LOCAL-IP>:<PORT>` on the other device (find `<YOUR-LOCAL-IP>` by running `ipconfig` in a terminal).
3. Ensure Windows Firewall allows incoming connections on ports `3000`, `3001`, `3003`, and `5000` if needed.

