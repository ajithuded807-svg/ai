import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();

// Allow your Vite dev server
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
if (!OPENROUTER_API_KEY) {
  console.error("❌ Missing OPENROUTER_API_KEY in server/.env");
  process.exit(1);
}

// A light “system prompt” so the model behaves like a shopping helper
const SYSTEM_PROMPT = `
You are a friendly AI shopping assistant for students.
- Ask 2-3 short questions if info is missing (budget, use case, brand/size).
- Keep answers concise with bullet points.
- No chain-of-thought. Provide final answers only.
`;

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// Simple non-streaming chat route (easier to start)
app.post("/api/chat", async (req, res) => {
  try {
    const { userMessage, history = [], model = "qwen/qwen-2.5-72b-instruct:free" } = req.body;

    // Build messages: system + history + latest user message
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history, // [{role:'user'|'assistant', content: '...'}]
      { role: "user", content: userMessage }
    ];

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        // Optional but recommended for attribution:
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "Shopping AI Assistant (Dev)"
      },
      body: JSON.stringify({
        model,               // e.g. "qwen/qwen-2.5-72b-instruct:free" or "deepseek/deepseek-chat:free"
        messages,
        temperature: 0.3,
        max_tokens: 600
      })
    });

    // Handle non-200 errors cleanly
    if (!response.ok) {
      const errTxt = await response.text();
      return res.status(response.status).json({ error: errTxt });
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content ?? "(no reply)";
    res.json({ reply, raw: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error talking to OpenRouter." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server listening on http://localhost:${PORT}`);
});