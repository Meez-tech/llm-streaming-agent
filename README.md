# llm-streaming-agent

> A tiny, readable **streaming AI agent** in TypeScript — OpenAI chat completions with **token streaming** *and* real **tool-calling**, in ~120 lines you can actually read.

Most examples show you *either* streaming *or* function-calling. The interesting part is doing both at once: stream the reply, let the model call tools mid-thought, run them, feed the results back, and loop until it's done. That loop is what turns a chatbot into an *agent* — and it's all here, no framework.

```
  llm-streaming-agent (gpt-4o-mini) — type a message, 'exit' to quit.
  Try: "what time is it?" or "what is 19 * (3 + 4)?"

you › what's 19 * (3 + 4), and what time is it right now?
ai  ›
  ⚙ calculate({"expression":"19 * (3 + 4)"}) → 133
  ⚙ get_current_time({}) → 2026-06-22T09:14:02.511Z
ai  › 19 × (3 + 4) = 133, and it's currently 09:14 UTC on 22 June 2026.

you › exit
```

## Quickstart

```bash
git clone https://github.com/Meez-tech/llm-streaming-agent.git
cd llm-streaming-agent
npm install
cp .env.example .env      # then add your OPENAI_API_KEY
npm start
```

## How it works

Two files, that's it:

- **[`src/tools.ts`](src/tools.ts)** — the tools the model can call. Each is a JSON-schema definition plus an implementation (`get_current_time`, `calculate`). Add your own here.
- **[`src/index.ts`](src/index.ts)** — the agent loop:

1. Send the conversation with `stream: true` and the tool definitions.
2. As chunks arrive, print text immediately **and** reassemble any tool calls (they come fragmented across chunks — stitched by `index`).
3. If the model asked for tools, run them, append each result as a `role: "tool"` message, and **loop** — the model now answers using the results.
4. When it returns text with no tool calls, the turn is done.

### A note on the `calculate` tool

It validates input against `^[\d\s+\-*/().]+$` before evaluating — you should **never** hand a model's raw output to `eval`. It's a deliberately small, safe example of the pattern.

## Extending it

Add a tool in three steps:

1. Add its schema to the `tools` array in `tools.ts`.
2. Add a `case` for it in `runTool`.
3. Ask the agent something that needs it.

Good next tools to try: a real weather API, a web search, a file reader, a database query.

## Project structure

```
llm-streaming-agent/
├── src/
│   ├── index.ts     # the streaming agent loop
│   └── tools.ts     # tool definitions + implementations
├── .env.example
├── package.json
└── README.md
```

## License

MIT © Ahmed Mohsen
