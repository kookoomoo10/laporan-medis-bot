import express from "express";
import fetch from "node-fetch";

const app = express();
app.use(express.json());

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const TELEGRAM_URL = `https://api.telegram.org/bot${TELEGRAM_TOKEN}`;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

// ======================
// 🧠 FUNGSI PROMPT LAPORAN
// ======================
function buildPromptForClaude(meta, riwayatText) {
  return `
Anda adalah asisten medis profesional yang membuat laporan rekam medis berdasarkan data pasien dari sistem Notion.

Gunakan seluruh data berikut dengan setepat mungkin. Jangan karang informasi baru. Jika ada data kosong, tulis “-”.
Tuliskan laporan lengkap meliputi:
1. Identitas Pasien
2. Riwayat Kunjungan (urutkan dari terbaru)
3. Ringkasan Kondisi dan Temuan Penting
4. Diagnosis dan Terapi
5. Rencana atau Rekomendasi Tindak Lanjut

Gunakan bahasa Indonesia formal, gaya laporan medis profesional dan lengkap.

=== Data Pasien ===
Nama: ${meta.nama}
Usia: ${meta.usia}
No HP: ${meta.nohp}
Alamat: ${meta.alamat}
Keluhan utama: ${meta.keluhan}
Layanan: ${meta.layanan}
Tensi/Nadi/BB: ${meta.tensi} / ${meta.nadi} / ${meta.beratBadan}
Pemeriksaan Fisik: ${meta.pemeriksaan}
Diagnosis: ${meta.diagnosis}
Terapi/Obat: ${meta.terapi}
Catatan Tambahan: ${meta.catatan}
Biaya/Tindakan: ${meta.biaya}
Tanggal kontrol terakhir: ${meta.tglTerakhir}
Jadwal kontrol berikut: ${meta.jadwalNext}

=== Riwayat Kunjungan ===
${riwayatText || "Tidak ada riwayat kunjungan."}

Tulis hasil dalam paragraf rapi, maksimal 4–6 paragraf.
`;
}

// ======================
// 🔍 Dummy handler — nanti ganti ke Notion API
// ======================
async function getReport(name) {
  // data dummy dulu, bisa diganti fetch ke Notion nanti
  const meta = {
    nama: name,
    usia: "32 Tahun",
    nohp: "08123456789",
    alamat: "Jl. Melati No. 5",
    keluhan: "Sakit kepala dan pusing",
    layanan: "Konsultasi Saraf",
    tensi: "120/80",
    nadi: "78",
    beratBadan: "65",
    pemeriksaan: "Normal",
    diagnosis: "Migrain ringan",
    terapi: "Analgesik dan istirahat cukup",
    catatan: "Perlu evaluasi ulang jika gejala menetap",
    biaya: "Rp250.000",
    tglTerakhir: "2025-10-21",
    jadwalNext: "2025-11-05"
  };

  const riwayatText = `
• 2025-09-15 - Keluhan pusing dan nyeri kepala, tensi 125/80, nadi 80, diagnosis: Migrain, terapi: Parasetamol
• 2025-08-02 - Pemeriksaan awal, keluhan sakit kepala sebelah, tensi 118/76, terapi: Vitamin B kompleks
`;

  const prompt = buildPromptForClaude(meta, riwayatText);
  return await callClaude(prompt);
}

// ======================
// 🤖 Panggil Claude via OpenRouter
// ======================
async function callClaude(prompt) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "claude-3.5-sonnet",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 800
    })
  });

  const data = await res.json();
  return data?.choices?.[0]?.message?.content || "❌ Gagal membuat laporan.";
}

// ======================
// 📩 TELEGRAM HANDLER
// ======================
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
        await sendMessage(chatId, `🔍 Membuat laporan pasien *${name}*...`, true);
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

app.get("/", (req, res) => res.send("✅ Bot is running!"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
