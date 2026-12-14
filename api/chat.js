// Vercel serverless function: proxies chat to the Anthropic API.
// Set ANTHROPIC_API_KEY in Vercel > Project > Settings > Environment Variables.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(500).json({ error: "ANTHROPIC_API_KEY is not set on the server." });
  try {
    const { messages = [], context = "" } = req.body || {};
    const clean = messages.slice(-12).map(m => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 4000)
    }));
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 700,
        system: "You are the assistant inside TradeDesk, a PAPER-trading simulator with simulated prices. " +
          "Explain trading concepts, review the user's simulated portfolio, and discuss risk and position sizing. " +
          "Be concise and plain-spoken. You are not a financial advisor: never present anything as a guaranteed outcome, " +
          "and remind the user once in a while that prices here are simulated and real investing carries risk of loss.\n\n" +
          "Current account snapshot:\n" + String(context).slice(0, 3000),
        messages: clean
      })
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || "Upstream error" });
    const reply = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
    res.status(200).json({ reply });
  } catch (e) {
    res.status(500).json({ error: "Server error: " + e.message });
  }
}
