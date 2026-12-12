# Parkin — "¿Se arma el parkin? Ya quedó."

Sistema multi-agente (Encuestador, Planificador ponderado, Reservador y Cobrador) construido con Next.js App Router, TypeScript, Vercel AI SDK (Gemini) y Upstash Redis para coordinar salidas grupales de punta a punta.

## Arquitectura
- **Frontend:** Next.js App Router + Tailwind CSS (Chat grupal + Panel en vivo de los 4 agentes + Barra de Demo sin login).
- **Orquestación:** Máquina de estados tipada (`POLLING → PLANNING → RESERVING → COLLECTING → DONE`) + Vercel AI SDK (`@ai-sdk/google`).
- **Capa Externa Desacoplada:** Patrón Adapter (`VenueProvider`, `BookingProvider`, `PaymentProvider`, `RoomStore`) con catálogo local curado + modo híbrido con fallback automático.

## División del Equipo (3 Personas)
Consulta [PLAN_3_DEVS.md](./PLAN_3_DEVS.md) para ver la propiedad de archivos, ramas (`dev/p1-frontend`, `dev/p2-agents-ai`, `dev/p3-api-providers`) y el flujo de integración automática con Antigravity.

## Flujo de Ramas y Auto-Integración
1. Cada integrante trabaja en su rama asignada (`dev/p1-frontend`, `dev/p2-agents-ai`, `dev/p3-api-providers`).
2. Al hacer `git push origin <tu-rama>`:
   - GitHub Actions ejecuta validación automática (`typecheck`, `lint`, `build`).
   - El watcher de **Antigravity** detecta commits nuevos, revisa el diff (tipos, arquitectura y conflictos), valida el proyecto e integra automáticamente a `main` si todo pasa limpio.
