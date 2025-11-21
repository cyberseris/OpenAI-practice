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

const PRODUCT_CATEGORIES = ["男裝","女裝","鞋子","3C","玩具","遊戲","煙酒","家具"]
/**
 * 生成商品分類標籤
 * @param {string} imageUrl - 圖片URL
 * @returns {Promise<Object>} - 包含標籤的對象
 */
async function generateProductCategories(imageUrl) {
  try {
    console.log(`生成商品分類標籤，圖片: ${imageUrl}`);

    // 定義可用的函式
    const tools = [
      {
        type: "function",
        name: "select_product_categories",
        description:
          "從預定義的商品分類標籤中選擇最適合的標籤，所有回應必須使用繁體中文",
        parameters: {
          type: "object",
          properties: {
            product_name: {
              type: "string",
              description: "產品名稱（必須使用繁體中文）",
            },
            product_description: {
              type: "string",
              description: "產品的簡短描述（必須使用繁體中文）",
            },
            categories: {
              type: "array",
              description:
                "從預定義分類中選擇的商品分類標籤，最多選擇5個最相關的標籤",
              items: {
                type: "string",
                enum: PRODUCT_CATEGORIES,
              },
              maxItems: 5,
            },
          },
          required: ["product_name", "product_description", "categories"],
        },
      },
    ];

    // 準備輸入
    const input = [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: "請分析這張產品圖片，從預定義的商品分類標籤中選擇最適合的標籤。請選擇最多5個最相關的標籤，並提供簡短的產品描述。請務必使用繁體中文回答，產品名稱和描述都必須是繁體中文。",
          },
          { type: "input_image", image_url: imageUrl },
        ],
      },
    ];

    // 發送 AI 請求
    const response = await openai.responses.create({
      model: "gpt-4o",
      input: input,
      tools: tools,
      tool_choice: "auto",
    });

    console.log("AI 回應:", response);

    // 檢查是否有函式被呼叫
    if (response.output && response.output.length > 0) {
      const functionCall = response.output.find(
        (call) => call.name === "select_product_categories"
      );

      if (functionCall) {
        // 解析函式參數
        const args = JSON.parse(functionCall.arguments);
        return {
          success: true,
          data: args,
        };
      }
    }

    // 如果沒有函式呼叫，返回錯誤
    return {
      success: false,
      error: "無法生成標籤",
    };
  } catch (error) {
    console.error("生成商品分類標籤出錯:", error);
    return {
      success: false,
      error: error.message,
    };
  }
}

// API 端點 - 商品分類標籤
app.post("/product-categories", async (req, res) => {
  try {
    const { imageUrl } = req.body;

    if (!imageUrl) {
      return res.status(400).json({ error: "請提供圖片URL" });
    }

    const result = await generateProductCategories(imageUrl);

    if (!result.success) {
      return res.status(500).json({ error: result.error || "無法生成標籤" });
    }

    res.json(result);
  } catch (error) {
    console.error("API 錯誤:", error);
    res.status(500).json({ error: error.message || "處理圖片標籤時發生錯誤" });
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