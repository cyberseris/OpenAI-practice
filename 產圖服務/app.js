const express = require("express");
const OpenAI = require("openai");
require("dotenv").config();

// 初始化 Express 應用程式
const app = express();
const PORT = process.env.PORT || 3000;

// 中間件設定
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 初始化 OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});


/**
 * 生成圖片
 * @param {string} prompt - 圖片描述提示
 * @param {string} size - 圖片尺寸
 * @returns {Promise<string>} - 生成的圖片URL
 */
async function generateImage(prompt, size = "1024x1024") {
  try {
    console.log(`生成圖片: "${prompt}", 尺寸: ${size}`);

    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: size,
      quality: "standard",
    });

    console.log("圖片生成回應:", response);

    // 回傳生成的圖片URL
    if (response.data && response.data.length > 0) {
      return {
        url: response.data[0].url,
        revised_prompt: response.data[0].revised_prompt,
      };
    } else {
      throw new Error("無法生成圖片");
    }
  } catch (error) {
    console.error("生成圖片出錯:", error);
    throw error;
  }
}

// API 端點 - 圖片生成
app.post("/image-generation", async (req, res) => {
  try {
    const { prompt, size } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "請提供圖片描述提示" });
    }

    const validSizes = ["1024x1024", "1024x1792", "1792x1024"];
    const imageSize = validSizes.includes(size) ? size : "1024x1024";

    const result = await generateImage(prompt, imageSize);

    res.json({
      image_url: result.url,
      revised_prompt: result.revised_prompt,
    });
  } catch (error) {
    console.error("API 錯誤:", error);
    res.status(500).json({ error: error.message || "生成圖片時發生錯誤" });
  }
});

// API 端點 - 圖片辨識
app.post("/image-analysis", async (req, res) => {
  try {
    const { message, imageUrl } = req.body;

    if (!imageUrl) {
      return res.status(400).json({ error: "請提供圖片URL" });
    }

    const answer = await processImageQuery(message, imageUrl);

    if (!answer) {
      return res.status(500).json({ error: "無法生成回答" });
    }

    res.json({ response: answer });
  } catch (error) {
    console.error("API 錯誤:", error);
    res.status(500).json({ error: error.message || "處理圖片查詢時發生錯誤" });
  }
});

// 啟動伺服器
app.listen(PORT, () => {
  console.log(`伺服器運行在 http://localhost:${PORT}`);
});