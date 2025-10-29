import express from "express";
import fetch from "node-fetch";

const app = express();
app.use(express.json());

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const TELEGRAM_URL = `https://api.telegram.org/bot${TELEGRAM_TOKEN}`;

// 🧠 Dummy Notion handler — nanti bisa kamu ganti pakai fetch ke Notion API
async function getReport(name) {
  return `Laporan medis pasien *${name}*:\n- Diagnosis: Migrain ringan\n- Tanggal: ${new Date().toLocaleDateString()}`;
}

app.post("/webhook", async (req, res) => {
  try {
    const message = req.body?.message?.text;
    const chatId = req.body?.message?.chat?.id;

    if (!message || !chatId) return res.sendStatus(200);

    if (message.startsWith("/laporan")) {
      const name = message.replace("/laporan", "").trim();
      if (!name) {
        await sendMessage(chatId, "Format salah.\nGunakan: `/laporan NamaPasien`", true);
      } else {
        const report = await getReport(name);
        await sendMessage(chatId, report, true);
      }
    } else {
      await sendMessage(chatId, "Perintah tidak dikenali.\nCoba: /laporan NamaPasien", true);
    }

    res.sendStatus(200);
  } catch (err) {
    console.error("Error handling Telegram:", err);
    res.sendStatus(500);
  }
});

async function sendMessage(chatId, text, markdown = false) {
  await fetch(`${TELEGRAM_URL}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: markdown ? "Markdown" : undefined,
    }),
  });
}

app.get("/", (req, res) => {
  res.send("Bot is running!");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
