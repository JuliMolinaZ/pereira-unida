import { createBot, createFlow, createProvider, MemoryDB } from "@builderbot/bot";
import { BaileysProvider } from "@builderbot/provider-baileys";
import { config } from "./config.js";
import { locationFlow, welcomeFlow } from "./flows/mainFlow.js";

async function main() {
  const adapterFlow = createFlow([welcomeFlow, locationFlow]);

  const adapterProvider = createProvider(BaileysProvider, config.botPhoneNumber
    ? { usePairingCode: true, phoneNumber: config.botPhoneNumber }
    : {});

  const adapterDB = new MemoryDB();

  const { httpServer } = await createBot({
    flow: adapterFlow,
    provider: adapterProvider,
    database: adapterDB,
  });

  httpServer(config.port);
  console.log(`[pereiraunida-bot] arriba, health check en http://localhost:${config.port}`);
}

main().catch((err) => {
  console.error("[pereiraunida-bot] error fatal:", err);
  process.exit(1);
});
