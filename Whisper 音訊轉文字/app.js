const express = require("express");
const OpenAI = require("openai");
const multer = require("multer");
const axios = require("axios");
const FormData = require("form-data");
require("dotenv").config();


// 初始化 Express 應用程式
const app = express();
const PORT = process.env.PORT || 3000;

// 中間件設定
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

// 初始化 OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// 設定檔案上傳 - 使用記憶體儲存
const upload = multer({
  storage: multer.memoryStorage(), // 使用記憶體儲存
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB 限制
  fileFilter: (req, file, cb) => {
    // 只允許音訊檔案
    if (file.mimetype.startsWith("audio/") || file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("請上傳音訊檔案"));
    }
  },
});

// 音訊轉文字函式 - 使用記憶體緩衝區
async function transcribeAudio(audioBuffer, mimeType, originalFilename) {
  try {
    // 取得副檔名
    const extension = originalFilename.split(".").pop() || "mp3";

    // 創建 FormData
    const form = new FormData();
    form.append("model", "whisper-1");
    form.append("language", "zh");

    // 直接將緩衝區添加到 FormData
    form.append("file", audioBuffer, {
      filename: `audio.${extension}`,
      contentType: mimeType,
    });

    // 使用 axios 發送請求到 OpenAI API
    const response = await axios.post(
      "https://api.openai.com/v1/audio/transcriptions",
      form,
      {
        headers: {
          ...form.getHeaders(),
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
      }
    );

    return {
      success: true,
      text: response.data.text,
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data?.error?.message || error.message,
    };
  }
}

// API 端點 - 音訊轉文字
app.post("/api/transcribe", upload.single("audio"), async (req, res) => {
  console.log("file received:", req.file);
  if (!req.file) {
    return res.status(400).json({ error: "請上傳音訊檔案" });
  }

  console.log(
    `收到音訊檔案: ${req.file.originalname}, 大小: ${req.file.size} bytes`
  );

  // 使用緩衝區而非檔案路徑
  const result = await transcribeAudio(
    req.file.buffer,
    req.file.mimetype,
    req.file.originalname
  );

  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

// 啟動伺服器
app.listen(PORT, () => {
  console.log(`伺服器運行在 http://localhost:${PORT}`);
});