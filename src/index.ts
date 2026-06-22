import OpenAI from "openai";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { tools, runTool } from "./tools.js";

/**
 * llm-streaming-agent — a minimal but real agent loop.
 *
 * It does two things most "hello world" examples skip:
 *   1. Streams the assistant's reply token-by-token.
 *   2. Lets the model CALL TOOLS, runs them, and feeds the results back —
 *      looping until the model is done. That loop is what makes it an "agent".
 */

const client = new OpenAI(); // reads OPENAI_API_KEY from the environment
const MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

if (!process.env.OPENAI_API_KEY) {
  console.error("\n  Set OPENAI_API_KEY first (see .env.example).\n");
  process.exit(1);
}

type Msg = OpenAI.Chat.Completions.ChatCompletionMessageParam;

const messages: Msg[] = [
  {
    role: "system",
    content:
      "You are a concise, helpful assistant. When a tool would give a more " +
      "accurate answer than guessing (time, math), call it instead of guessing.",
  },
];

/**
 * Run one streamed turn. Prints assistant text as it arrives and reassembles
 * any tool calls from the streamed deltas. Returns the assembled message.
 */
async function streamTurn(): Promise<Msg> {
  const stream = await client.chat.completions.create({
    model: MODEL,
    messages,
    tools,
    stream: true,
  });

  let content = "";
  const toolCalls: any[] = [];

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta;
    if (!delta) continue;

    if (delta.content) {
      content += delta.content;
      process.stdout.write(delta.content);
    }

    // Tool calls arrive in fragments across chunks — stitch them by index.
    for (const tc of delta.tool_calls ?? []) {
      const i = tc.index;
      toolCalls[i] ??= { id: "", type: "function", function: { name: "", arguments: "" } };
      if (tc.id) toolCalls[i].id = tc.id;
      if (tc.function?.name) toolCalls[i].function.name += tc.function.name;
      if (tc.function?.arguments) toolCalls[i].function.arguments += tc.function.arguments;
    }
  }

  return {
    role: "assistant",
    content: content || null,
    ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
  } as Msg;
}

const rl = createInterface({ input, output });

console.log(`\n  llm-streaming-agent (${MODEL}) — type a message, 'exit' to quit.`);
console.log("  Try: \"what time is it?\" or \"what is 19 * (3 + 4)?\"\n");

try {
  while (true) {
    const userInput = (await rl.question("you › ")).trim();
    if (!userInput) continue;
    if (userInput === "exit" || userInput === "quit") break;

    messages.push({ role: "user", content: userInput });
    process.stdout.write("ai  › ");

    // Agent loop: keep going while the model asks to use tools.
    while (true) {
      const assistant = await streamTurn();
      messages.push(assistant);

      const calls = (assistant as any).tool_calls as any[] | undefined;
      if (!calls?.length) {
        process.stdout.write("\n\n");
        break;
      }

      process.stdout.write("\n");
      for (const call of calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {
          /* leave args empty on malformed JSON */
        }
        const result = runTool(call.function.name, args);
        console.log(`  ⚙ ${call.function.name}(${call.function.arguments}) → ${result}`);
        messages.push({ role: "tool", tool_call_id: call.id, content: String(result) });
      }
      process.stdout.write("ai  › ");
    }
  }
} finally {
  rl.close();
  console.log("");
}
