import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Falta la variable de entorno ${name}. Copiá .env.example a .env y completala.`
    );
  }
  return value;
}

export const config = {
  botPhoneNumber: process.env.BOT_PHONE_NUMBER ?? "",
  pereiraApiBaseUrl: required("PEREIRA_API_BASE_URL").replace(/\/+$/, ""),
  pereiraApiKey: required("PEREIRA_API_KEY"),
  openaiApiKey: required("OPENAI_API_KEY"),
  openaiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
  port: Number(process.env.PORT) || 3008,
};
