const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");

const openaiKey = defineSecret("OPENAI_API_KEY");

exports.askAI = onRequest(
  { secrets: [openaiKey], cors: ["https://hamster-care-b2975.web.app"] },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    const { message, history } = req.body;
    if (!message) {
      res.status(400).json({ error: "message required" });
      return;
    }

    const messages = [
      {
        role: "system",
        content:
          "あなたはハムスターの専門家です。ハムスターの飼育、健康、行動、食事について日本語で親切・丁寧に答えてください。回答は200文字以内で簡潔にしてください。",
      },
      ...(history || []),
      { role: "user", content: message },
    ];

    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiKey.value()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages,
          max_tokens: 400,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        res.status(500).json({ error: err });
        return;
      }

      const data = await response.json();
      const reply = data.choices[0].message.content;
      res.json({ reply });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  }
);
