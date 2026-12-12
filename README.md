# Mireva HRMS

Human Resource Management System. Foundation only: no auth or HRMS modules yet.

```
mireva-hrms/
├── backend/     Express + TypeScript + MongoDB API (port 5000), own package.json
├── docs/        Project documentation
├── public/      Static assets
├── src/         Next.js app (App Router, `@/` alias)
├── components.json   shadcn/ui config
└── package.json      Frontend: Next.js, React, TypeScript, Tailwind, shadcn/ui, Lucide
```

## Setup
```bash
npm install                      # frontend (root)
cd backend && npm install        # backend
cp .env.example .env             # inside backend (PowerShell: Copy-Item)
```

## Run (two terminals)
```bash
npm run dev                      # frontend  -> http://localhost:3000
cd backend && npm run dev        # backend   -> http://localhost:5000/api/health
```

## Backend env (`backend/.env`)
`PORT`, `NODE_ENV`, `CORS_ORIGIN`, `MONGODB_URI`, `MONGODB_DB`

## Scripts
Frontend: `dev`, `build`, `start`, `lint`. Backend: `dev`, `build`, `start`, `typecheck`.
Add UI components with `npx shadcn@latest add <component>`.
