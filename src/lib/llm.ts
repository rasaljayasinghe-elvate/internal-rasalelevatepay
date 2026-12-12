/** Shared Claude / Grok caller for extract + AI vetting. */

type Provider = "claude" | "grok";

function getProvider(): Provider {
  const p = (process.env.EXTRACT_PROVIDER ?? "grok").toLowerCase();
  if (p !== "claude" && p !== "grok") {
    throw new Error(`Unknown EXTRACT_PROVIDER "${p}" — expected "claude" or "grok"`);
  }
  return p;
}

async function callClaude(prompt: string): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
      max_tokens: 2000,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) throw new Error(`Claude API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const text = data.content?.[0]?.text;
  if (typeof text !== "string") throw new Error("Claude response had no text content");
  return text;
}

async function callGrok(prompt: string, json = false): Promise<string> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) throw new Error("XAI_API_KEY is not set");

  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.XAI_MODEL ?? "grok-4",
      messages: [{ role: "user", content: prompt }],
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) throw new Error(`Grok API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== "string") throw new Error("Grok response had no message content");
  return text;
}

function stripFences(raw: string): string {
  return raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
}

export async function callModelText(prompt: string): Promise<string> {
  const provider = getProvider();
  return provider === "claude" ? callClaude(prompt) : callGrok(prompt, false);
}

export async function callModelJson(prompt: string): Promise<unknown> {
  const provider = getProvider();
  const raw = provider === "claude" ? await callClaude(prompt) : await callGrok(prompt, true);
  return JSON.parse(stripFences(raw));
}
