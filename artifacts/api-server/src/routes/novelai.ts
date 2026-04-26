import { Router, type IRouter } from "express";
import AdmZip from "adm-zip";

const router: IRouter = Router();

const NOVELAI_API_URL = "https://image.novelai.net/ai/generate-image";

interface CharacterInput {
  prompt: string;
  negativePrompt?: string;
  referenceImage?: string;
  referenceStrength?: number;
}

interface VibeInput {
  imageBase64: string;
  infoExtracted: number;
  strength: number;
}

async function callNovelAI(payload: object, apiKey: string): Promise<Response> {
  return fetch(NOVELAI_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/x-zip-compressed, */*",
    },
    body: JSON.stringify(payload),
  });
}

router.post("/novelai/generate", async (req, res) => {
  const {
    apiKey,
    model = "nai-diffusion-4-5-full",
    prompt,
    negativePrompt = "",
    width = 832,
    height = 1216,
    steps = 28,
    scale = 6,
    seed = -1,
    sampler = "k_euler",
    noiseSchedule = "native",
    qualityToggle = true,
    ucPreset = 0,
    smea = false,
    smeaDyn = false,
    characters = [],
    vibes = [],
  } = req.body as {
    apiKey?: string;
    model?: string;
    prompt?: string;
    negativePrompt?: string;
    width?: number;
    height?: number;
    steps?: number;
    scale?: number;
    seed?: number;
    sampler?: string;
    noiseSchedule?: string;
    qualityToggle?: boolean;
    ucPreset?: number;
    smea?: boolean;
    smeaDyn?: boolean;
    characters?: CharacterInput[];
    vibes?: VibeInput[];
  };

  if (!apiKey) {
    res.status(400).json({ error: "缺少 API Key" });
    return;
  }

  if (!prompt) {
    res.status(400).json({ error: "提示词不能为空" });
    return;
  }

  const actualSeed = seed === -1 ? Math.floor(Math.random() * 4294967295) : seed;

  const isV4Model = model.startsWith("nai-diffusion-4");

  // Build char_captions for v4_prompt (positive prompts per character)
  const charPositiveCaptions = characters
    .filter(c => c.prompt?.trim())
    .map(c => ({
      char_caption: c.prompt.trim(),
      centers: [{ x: 0.5, y: 0.5 }],
    }));

  // Build char_captions for v4_negative_prompt (negative prompts per character)
  const charNegativeCaptions = characters.map(c => ({
    char_caption: (c.negativePrompt ?? "").trim(),
  }));

  const hasCharacters = charPositiveCaptions.length > 0;

  // Build vibe transfer arrays
  const hasVibes = vibes.length > 0;
  const referenceImageMultiple = vibes.map(v => v.imageBase64);
  const referenceInfoExtractedMultiple = vibes.map(v => v.infoExtracted);
  const referenceStrengthMultiple = vibes.map(v => v.strength);

  const novelaiPayload = {
    input: prompt,
    model,
    action: "generate",
    parameters: {
      params_version: isV4Model ? 3 : 1,
      width,
      height,
      scale,
      sampler,
      steps,
      seed: actualSeed,
      n_samples: 1,
      ucPreset,
      qualityToggle,
      sm: smea,
      sm_dyn: smeaDyn,
      dynamic_thresholding: false,
      controlnet_strength: 1,
      legacy: false,
      add_original_image: true,
      cfg_rescale: 0,
      noise_schedule: noiseSchedule,
      legacy_v3_extend: false,
      use_coords: false,
      noise: 0,
      extra_noise_seed: actualSeed,
      prompt,
      negative_prompt: negativePrompt,
      // Vibe Transfer
      ...(hasVibes && {
        reference_image_multiple: referenceImageMultiple,
        reference_information_extracted_multiple: referenceInfoExtractedMultiple,
        reference_strength_multiple: referenceStrengthMultiple,
      }),
      ...(isV4Model && {
        characterPrompts: [],
        v4_prompt: {
          caption: {
            base_caption: prompt,
            char_captions: charPositiveCaptions,
          },
          use_coords: false,
          use_order: hasCharacters,
        },
        v4_negative_prompt: {
          caption: {
            base_caption: negativePrompt,
            char_captions: charNegativeCaptions,
          },
          legacy_uc: false,
        },
        deliberate_euler_ancestral_bug: false,
        prefer_brownian: true,
      }),
    },
  };

  const parseNovelAIError = async (response: Response): Promise<string> => {
    const status = response.status;
    if (status === 401) return "API Key 无效，请检查后重试";
    if (status === 402) return "账户点数不足，请充值后再试";
    if (status === 429) return "请求过于频繁，请稍后再试";
    try {
      const body = await response.text();
      console.error(`[NovelAI] ${status} response body:`, body.slice(0, 500));
      const parsed = JSON.parse(body) as { message?: string };
      if (parsed.message) return `NovelAI 错误: ${parsed.message}`;
    } catch {
      // ignore parse errors
    }
    return `NovelAI 错误: ${status}`;
  };

  // Attempt with one automatic retry on 500
  let novelaiResponse: Response;
  try {
    novelaiResponse = await callNovelAI(novelaiPayload, apiKey);

    // Retry once on 500 (transient server errors)
    if (novelaiResponse.status === 500) {
      console.warn("[NovelAI] Got 500, retrying in 1s...");
      await new Promise(r => setTimeout(r, 1000));
      novelaiResponse = await callNovelAI(novelaiPayload, apiKey);
    }
  } catch (err) {
    res.status(500).json({ error: "无法连接到 NovelAI 服务" });
    return;
  }

  if (!novelaiResponse.ok) {
    const errorMessage = await parseNovelAIError(novelaiResponse);
    res.status(novelaiResponse.status >= 500 ? 500 : novelaiResponse.status).json({ error: errorMessage });
    return;
  }

  const zipBuffer = Buffer.from(await novelaiResponse.arrayBuffer());

  let imageBase64: string;
  try {
    const zip = new AdmZip(zipBuffer);
    const entries = zip.getEntries();
    const imageEntry = entries.find(
      (e) => e.entryName.endsWith(".png") || e.entryName.endsWith(".jpg") || e.entryName.endsWith(".webp"),
    );

    if (!imageEntry) {
      res.status(500).json({ error: "从 NovelAI 收到无效响应（未找到图片）" });
      return;
    }

    const imageBuffer = imageEntry.getData();
    imageBase64 = imageBuffer.toString("base64");
  } catch (err) {
    res.status(500).json({ error: "解析图片数据失败" });
    return;
  }

  res.json({ imageBase64, seed: actualSeed });
});

export default router;
