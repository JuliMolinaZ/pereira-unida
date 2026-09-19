import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { config } from "../config.js";
import { SYSTEM_PROMPT } from "./systemPrompt.js";
import { TOOL_DEFINITIONS, runTool, type ToolContext } from "./tools.js";

const openai = new OpenAI({ apiKey: config.openaiApiKey });

/** Historial por conversación, sin el system prompt (se antepone en cada llamada). */
export type ConversationHistory = ChatCompletionMessageParam[];

const MAX_HISTORY_MESSAGES = 20;
const MAX_TOOL_ROUNDS = 4;

export async function handleMessage(
  history: ConversationHistory,
  userText: string,
  ctx: ToolContext
): Promise<{ reply: string; history: ConversationHistory }> {
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history,
    { role: "user", content: userText },
  ];

  let finalText = "Perdón, tuve un problema para responder. Contame de nuevo qué necesitás.";

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const completion = await openai.chat.completions.create({
      model: config.openaiModel,
      messages,
      tools: TOOL_DEFINITIONS,
    });

    const choice = completion.choices[0]?.message;
    if (!choice) break;

    messages.push(choice);

    if (!choice.tool_calls || choice.tool_calls.length === 0) {
      finalText = choice.content?.trim() || finalText;
      break;
    }

    for (const call of choice.tool_calls) {
      if (call.type !== "function") continue;
      const result = await runTool(call.function.name, call.function.arguments, ctx);
      messages.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }

  const newHistory = messages.slice(1).filter((m) => m.role !== "system") as ConversationHistory;
  return { reply: finalText, history: trimHistory(newHistory) };
}

/** Recorta el historial sin dejar un mensaje "tool" colgado al principio
 * (rompería la próxima llamada: la API exige que todo mensaje "tool" venga
 * justo después del "assistant" que pidió esa tool_call). */
function trimHistory(history: ConversationHistory): ConversationHistory {
  let trimmed = history.slice(-MAX_HISTORY_MESSAGES);
  while (trimmed.length > 0 && trimmed[0].role === "tool") {
    trimmed = trimmed.slice(1);
  }
  return trimmed;
}
