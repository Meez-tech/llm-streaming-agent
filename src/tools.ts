import type OpenAI from "openai";

/**
 * The tools the agent can call. Each has a JSON-schema definition (sent to the
 * model) and an implementation in `runTool`. Add your own here — that's the
 * fun part.
 */
export const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "get_current_time",
      description: "Get the current date and time as an ISO 8601 string.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "calculate",
      description:
        "Evaluate a basic arithmetic expression and return the result. " +
        "Supports + - * / ( ) only.",
      parameters: {
        type: "object",
        properties: {
          expression: {
            type: "string",
            description: 'The arithmetic expression, e.g. "19 * (3 + 4)".',
          },
        },
        required: ["expression"],
        additionalProperties: false,
      },
    },
  },
];

export function runTool(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case "get_current_time":
      return new Date().toISOString();

    case "calculate": {
      const expression = String(args.expression ?? "");
      // Only allow digits, whitespace and basic math operators — never eval
      // arbitrary input from a model.
      if (!/^[\d\s+\-*/().]+$/.test(expression)) {
        return "Error: only basic arithmetic (+ - * / parentheses) is allowed.";
      }
      try {
        const result = Function(`"use strict"; return (${expression});`)();
        return String(result);
      } catch {
        return "Error: could not evaluate that expression.";
      }
    }

    default:
      return `Error: unknown tool "${name}".`;
  }
}
