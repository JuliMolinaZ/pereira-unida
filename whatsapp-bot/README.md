# Pereira Unida — Bot de WhatsApp

Worker Node.js independiente (no corre en Vercel). Usa `@builderbot/provider-baileys` para WhatsApp y OpenAI (`gpt-4o-mini`, function calling) para responder. Nunca toca Supabase directo: todo lo que lee o escribe pasa por `/api/public/v1/*` del monorepo principal (mismo contrato que cualquier integración externa — ver README raíz, sección "API pública").

## Alcance (Fase 1)

Solo **consultas** (necesidades activas, puntos de acopio, líneas de emergencia) y **creación** (reportar una necesidad, registrar un centro de acopio). Familia/personas/cédulas y ayudantes quedan fuera a propósito — ver `src/ai/systemPrompt.ts`.

## 1. Configurar

```bash
cd whatsapp-bot
npm install
cp .env.example .env
```

Completá `.env`:

- `PEREIRA_API_BASE_URL`: URL del deploy en Vercel del monorepo (ej. `https://pereiraunida.com`).
- `PEREIRA_API_KEY`: la misma key que `PUBLIC_API_KEY` en las env vars de Vercel.
- `OPENAI_API_KEY`: key de OpenAI con acceso a `gpt-4o-mini`.
- `BOT_PHONE_NUMBER`: número de WhatsApp **nuevo y exclusivo** para el bot (prepago/eSIM), en formato internacional sin `+` (ej. `573000000000`). **Nunca** un número personal — el código no lo expone en ningún mensaje, pero además no debe pertenecerle a nadie del equipo. Si lo dejás vacío, el login usa QR en vez de pairing code.

## 2. Correr localmente

```bash
npm run dev
```

Primer arranque: si definiste `BOT_PHONE_NUMBER`, la terminal muestra un pairing code para vincular ese número desde WhatsApp (Dispositivos vinculados → Vincular con número de teléfono). Si no lo definiste, escanea el QR que aparece en la terminal. La sesión queda guardada en disco (carpeta que crea Baileys al lado de `src/`) — no hace falta repetir esto en cada restart mientras esa carpeta persista.

## 3. Desplegar (Railway / Render / VPS)

Este worker necesita un proceso 24/7 con filesystem persistente para la sesión de Baileys — **no** es apto para Vercel (serverless, sin proceso long-lived ni disco persistente).

1. Subí este directorio (`whatsapp-bot/`) como su propio servicio en Railway/Render, o cloná el repo completo en un VPS y corré los comandos desde acá.
2. Comando de arranque: `npm install && npm start`.
3. Cargá las mismas variables de entorno de `.env.example` en el panel del host.
4. Asegurate de que el volumen/disco donde corre el proceso sea persistente entre deploys (para no tener que re-vincular el número cada vez).
5. Primer arranque en el host: mirá los logs para el pairing code / QR y vinculá el número ahí (una sola vez).

## Arquitectura

```
src/
  config.ts            Variables de entorno
  api/pereiraClient.ts Cliente tipado de /api/public/v1/* (ayudas, acopio) + /api/offline-kit + /api/geocode
  ai/
    systemPrompt.ts     Alcance, tono y reglas del asistente
    tools.ts            Definición de las 5 tools (function calling) + su ejecución
    agent.ts            Loop de Chat Completions con tool calling (gpt-4o-mini)
  flows/mainFlow.ts      Flow de builderbot: EVENTS.WELCOME (catch-all de texto) + EVENTS.LOCATION
  index.ts               createBot + BaileysProvider + MemoryDB
```

`MemoryDB` (en RAM) alcanza para Fase 1: el estado por conversación es solo el historial de chat y una ubicación compartida reciente, no hace falta persistirlo entre restarts. Si el volumen de conversaciones crece, cambiar a una base real es cuestión de swapear el adapter de `@builderbot/bot`.
