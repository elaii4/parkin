# División de Trabajo — Equipo de 3 Personas (Parkin)

**Meta:** Entrega antes de las **12:00 p.m. MX / 1:00 p.m. PA** (Feature Freeze: **10:30 a.m. PA / 9:30 a.m. MX**).
**Regla de oro:** Todos trabajan contra los contratos compartidos en `src/lib/types.ts` y `src/lib/providers/interfaces.ts`. Nadie modifica archivos fuera de su zona sin avisar.

---

## Persona 1 — Frontend & Demo Experience (`dev/p1-frontend`)
**Dueño de:**
- `src/app/page.tsx` (Landing "Armar Parkin" en 1 clic + presets)
- `src/app/r/[roomId]/page.tsx` (Layout 2 columnas + polling cada `1.5s`)
- `src/components/ChatPanel.tsx` (Chat grupal con burbujas por agente y estado)
- `src/components/DemoToolbar.tsx` (Link compartible, switcher de perfiles `Organizador / Ana / Luis / Sofía`, botón `Simular respuestas` y `Cerrar encuesta`)
- `src/components/AgentPanel.tsx`, `ScoreCard.tsx`, `BookingCard.tsx`, `PaymentCard.tsx` (Panel en vivo de agentes, desglose visual del score ponderado, tarjeta de reserva `.ics` y tracker de cobros con QR)

**Entregables:**
1. UI funcional con datos mock desde la hora 1 (sin esperar al backend).
2. Conexión a `/api/rooms`, `/api/rooms/[id]`, `/api/rooms/[id]/messages` y `/api/rooms/[id]/actions`.
3. Guion visual pulido para la demo de 3 minutos.

---

## Persona 2 — Motor Multi-Agente, Gemini & Algoritmo Ponderado (`dev/p2-agents-ai`)
**Dueño de:**
- `src/lib/agents/orchestrator.ts` (Máquina de estados: `POLLING → PLANNING → RESERVING → COLLECTING → DONE`)
- `src/lib/agents/scoring.ts` (Algoritmo ponderado puro en TS: filtro de vetos duros + `35% presupuesto + 30% vibe + 20% zona + 15% disponibilidad/rating`)
- `src/lib/agents/encuestador.ts` (Extracción NLP con Gemini + Zod de 4 dimensiones + vetos + auto-nudge a rezagados)
- `src/lib/agents/planificador.ts` (Llama a `scoring.ts` + explicación de Top 3 con Gemini)
- `src/lib/agents/reservador.ts` (Llama a `BookingProvider` + anuncio de confirmación)
- `src/lib/agents/cobrador.ts` (Split equitativo/editable + propina + `PaymentProvider` + nudge automático solo a morosos)

**Entregables:**
1. `scoring.ts` determinístico y testeable sin API key.
2. Los 4 agentes usando `@ai-sdk/google` (Gemini) con fallback determinístico si hay timeout o rate limit.
3. Emisión de `AgentEvent` claros en cada transición para el panel en vivo.

---

## Persona 3 — Backend API, Persistencia & Capa Desacoplada de Providers (`dev/p3-api-providers`)
**Dueño de:**
- `src/lib/store/` (`room-store.ts`, `redis-store.ts` con Upstash, `memory-store.ts` fallback local)
- `src/lib/providers/venues/` (`local-catalog.ts` con 15-20 lugares reales curados, `google-places.ts` opcional, `hybrid-venues.ts` con fallback automático)
- `src/lib/providers/booking/mock-booking.ts` (Confirmación `PK-XXXX` + generador de archivo `.ics`)
- `src/lib/providers/payment/mock-payment.ts` (Links y payload QR por invitado)
- `src/app/api/rooms/**` (Endpoints REST: crear sala, obtener estado, enviar mensaje, ejecutar acciones rápidas)
- Deploy continuo en Vercel + variables de entorno (`GOOGLE_GENERATIVE_AI_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `GOOGLE_PLACES_API_KEY` opcional)

**Entregables:**
1. App desplegada en Vercel desde el minuto 30.
2. Endpoints REST estables que conectan `RoomStore` + `Providers` + `Orchestrator`.
3. Capa de providers 100% independiente (si se apaga Google Places o Redis, el sistema sigue vivo).

---

## Flujo de Trabajo Git + Auto-Integración con Antigravity
1. Cada persona crea/usa su rama:
   ```bash
   git checkout -b dev/p1-frontend   # Persona 1
   git checkout -b dev/p2-agents-ai  # Persona 2
   git checkout -b dev/p3-api-providers # Persona 3
   ```
2. Hace commits pequeños y `git push origin <su-rama>`.
3. Antigravity detecta el push automáticamente, revisa el diff, corre `typecheck`/`build` y si pasa sin conflictos lo integra en `main`.
