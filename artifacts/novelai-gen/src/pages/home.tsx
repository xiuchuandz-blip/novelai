import React, { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useGenerateImage } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  Download, Sparkles, Loader2, RefreshCw, Wand2, History,
  Plus, Trash2, User, ImagePlus, Repeat2,
} from "lucide-react";

const formSchema = z.object({
  apiKey: z.string().min(1, "请输入 NovelAI API Key"),
  model: z.string().optional(),
  prompt: z.string().min(1, "请输入正向提示词"),
  negativePrompt: z.string().optional(),
  width: z.number().min(64).max(2048),
  height: z.number().min(64).max(2048),
  steps: z.number().min(1).max(50),
  scale: z.number().min(1).max(10),
  seed: z.number(),
  sampler: z.string().optional(),
  noiseSchedule: z.string().optional(),
  qualityToggle: z.boolean().optional(),
  ucPreset: z.number().optional(),
  smea: z.boolean().optional(),
  smeaDyn: z.boolean().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface CharacterEntry {
  id: string;
  prompt: string;
  negativePrompt: string;
  referenceImage?: string;
  referenceStrength: number;
}

interface VibeEntry {
  id: string;
  imageBase64: string;
  infoExtracted: number;
  strength: number;
}

interface HistoryItem {
  id: string;
  imageBase64: string;
  prompt: string;
  seed: number;
  timestamp: number;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip data URL prefix, keep only raw base64
      resolve(result.split(",")[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Home() {
  const { toast } = useToast();
  const [apiKey, setApiKey] = useLocalStorage<string>("novelai_api_key", "");
  const [history, setHistory] = useLocalStorage<HistoryItem[]>("novelai_history", []);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [characters, setCharacters] = useState<CharacterEntry[]>([]);
  const [vibes, setVibes] = useState<VibeEntry[]>([]);

  // Preview data URLs for display (kept separate from raw base64 sent to API)
  const [vibePreviewUrls, setVibePreviewUrls] = useState<Record<string, string>>({});
  const [charRefPreviewUrls, setCharRefPreviewUrls] = useState<Record<string, string>>({});

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      apiKey: apiKey,
      model: "nai-diffusion-4-5-full",
      prompt: "masterpiece, best quality, highly detailed, scenic background",
      negativePrompt: "nsfw, lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, normal quality, jpeg artifacts, signature, watermark, username, blurry",
      width: 832,
      height: 1216,
      steps: 28,
      scale: 6,
      seed: -1,
      sampler: "k_euler",
      noiseSchedule: "native",
      qualityToggle: true,
      ucPreset: 0,
      smea: false,
      smeaDyn: false,
    },
  });

  const { setValue, watch } = form;
  const currentApiKey = watch("apiKey");

  useEffect(() => {
    if (currentApiKey !== apiKey) setApiKey(currentApiKey);
  }, [currentApiKey, apiKey, setApiKey]);

  const generateImage = useGenerateImage();
  const mutateFnRef = useRef(generateImage.mutate);
  mutateFnRef.current = generateImage.mutate;

  // ── Characters ──────────────────────────────────────────────────────────────
  const addCharacter = () => {
    setCharacters(prev => [
      ...prev,
      { id: Math.random().toString(36).substring(2, 9), prompt: "", negativePrompt: "", referenceStrength: 0.6 }
    ]);
  };

  const removeCharacter = (id: string) => {
    setCharacters(prev => prev.filter(c => c.id !== id));
    setCharRefPreviewUrls(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  const updateCharacter = (id: string, field: keyof Omit<CharacterEntry, "id">, value: string | number) => {
    setCharacters(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleCharRefUpload = async (id: string, file: File) => {
    const base64 = await readFileAsBase64(file);
    const dataUrl = await readFileAsDataUrl(file);
    updateCharacter(id, "referenceImage", base64);
    setCharRefPreviewUrls(prev => ({ ...prev, [id]: dataUrl }));
  };

  const removeCharRef = (id: string) => {
    updateCharacter(id, "referenceImage", "");
    setCharRefPreviewUrls(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  // ── Vibe Transfer ────────────────────────────────────────────────────────────
  const handleVibeUpload = async (file: File) => {
    const base64 = await readFileAsBase64(file);
    const dataUrl = await readFileAsDataUrl(file);
    const id = Math.random().toString(36).substring(2, 9);
    setVibes(prev => [...prev, { id, imageBase64: base64, infoExtracted: 1.0, strength: 0.6 }]);
    setVibePreviewUrls(prev => ({ ...prev, [id]: dataUrl }));
  };

  const removeVibe = (id: string) => {
    setVibes(prev => prev.filter(v => v.id !== id));
    setVibePreviewUrls(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  const updateVibe = (id: string, field: "infoExtracted" | "strength", value: number) => {
    setVibes(prev => prev.map(v => v.id === id ? { ...v, [field]: value } : v));
  };

  // ── Submit ───────────────────────────────────────────────────────────────────
  const onSubmit = (data: FormValues) => {
    const finalSeed = data.seed === -1 ? Math.floor(Math.random() * 4294967295) : data.seed;

    const payload = {
      ...data,
      seed: finalSeed,
      characters: characters.map(c => ({
        prompt: c.prompt,
        negativePrompt: c.negativePrompt,
        referenceImage: c.referenceImage || undefined,
        referenceStrength: c.referenceStrength,
      })),
      vibes: vibes.map(v => ({
        imageBase64: v.imageBase64,
        infoExtracted: v.infoExtracted,
        strength: v.strength,
      })),
    };

    mutateFnRef.current({ data: payload }, {
      onSuccess: (res) => {
        setCurrentImage(res.imageBase64);
        const newHistoryItem: HistoryItem = {
          id: Math.random().toString(36).substring(2, 9),
          imageBase64: res.imageBase64,
          prompt: payload.prompt,
          seed: res.seed,
          timestamp: Date.now(),
        };
        setHistory(prev => [newHistoryItem, ...prev].slice(0, 10));
        toast({ title: "生成成功", description: `种子: ${res.seed}` });
      },
      onError: (err) => {
        const apiMsg = (err.data as { error?: string } | null)?.error;
        let description = apiMsg || err.message || "未知错误";
        // Friendlier messages for common network-layer failures
        if (!apiMsg) {
          const msg = (err.message ?? "").toLowerCase();
          if (msg.includes("failed to fetch") || msg.includes("networkerror") || msg.includes("load failed")) {
            description = "网络连接中断，请检查网络后重试（若使用代理请确保代理正常）";
          } else if (msg.includes("abort")) {
            description = "请求被中断，请重新点击生成";
          }
        }
        toast({ variant: "destructive", title: "生成失败", description });
      }
    });
  };

  const handleDownload = (base64Data: string, seed: number) => {
    if (!base64Data) return;
    const a = document.createElement("a");
    a.href = `data:image/png;base64,${base64Data}`;
    a.download = `novelai_${seed}_${Date.now()}.png`;
    a.click();
  };

  const setSize = (w: number, h: number) => { setValue("width", w); setValue("height", h); };
  const isGenerating = generateImage.isPending;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row overflow-hidden font-sans">

      {/* ── Left Sidebar ────────────────────────────────────────────────── */}
      <aside className="w-full md:w-[420px] lg:w-[480px] h-screen overflow-y-auto border-r border-border bg-card/50 backdrop-blur flex-shrink-0 p-6 space-y-8 scrollbar-hide">

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/30">
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">创意工坊</h1>
            <p className="text-xs text-muted-foreground">NovelAI 个人工作站</p>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

            {/* ── API Key + Model + Sampler + Noise ── */}
            <div className="space-y-4">
              <FormField control={form.control} name="apiKey" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground">API 密钥</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="sk-..." className="font-mono text-sm bg-background/50" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="model" render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel className="text-muted-foreground">模型</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-background/50">
                          <SelectValue placeholder="选择模型" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="nai-diffusion-4-5-full">V4.5 Full（最新推荐）</SelectItem>
                        <SelectItem value="nai-diffusion-4-5-curated">V4.5 Curated（精选）</SelectItem>
                        <SelectItem value="nai-diffusion-4-full">V4 Full</SelectItem>
                        <SelectItem value="nai-diffusion-4-curated-preview">V4 Curated</SelectItem>
                        <SelectItem value="nai-diffusion-3">V3 Anime</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />

                <FormField control={form.control} name="sampler" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-muted-foreground">采样器</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-background/50">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="k_euler">Euler</SelectItem>
                        <SelectItem value="k_euler_ancestral">Euler Ancestral</SelectItem>
                        <SelectItem value="k_dpmpp_2s_ancestral">DPM++ 2S Ancestral</SelectItem>
                        <SelectItem value="k_dpmpp_2m">DPM++ 2M</SelectItem>
                        <SelectItem value="k_dpmpp_sde">DPM++ SDE</SelectItem>
                        <SelectItem value="ddim_v3">DDIM</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />

                <FormField control={form.control} name="noiseSchedule" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-muted-foreground">噪声调度</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-background/50">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="native">Native</SelectItem>
                        <SelectItem value="karras">Karras</SelectItem>
                        <SelectItem value="exponential">Exponential</SelectItem>
                        <SelectItem value="polyexponential">Polyexponential</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
            </div>

            {/* ── Base Prompts ── */}
            <div className="space-y-3">
              <FormField control={form.control} name="prompt" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-primary/90">
                    基础正向提示词
                    <span className="ml-2 text-xs font-normal text-muted-foreground">画风 / 场景 / 质量</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea placeholder="整体画风和场景，如：masterpiece, anime style, outdoor..." className="min-h-[90px] resize-none font-mono text-sm leading-relaxed bg-background/50" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="negativePrompt" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-destructive/80">
                    基础反向提示词
                    <span className="ml-2 text-xs font-normal text-muted-foreground">整体排除</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea placeholder="不想要的元素..." className="min-h-[65px] resize-none font-mono text-sm leading-relaxed bg-background/50" {...field} />
                  </FormControl>
                </FormItem>
              )} />
            </div>

            {/* ── Character Prompts ── */}
            <div className="space-y-3 pt-2 border-t border-border/50">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-primary/70" />
                    角色提示词
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">描述画面中每个具体角色</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addCharacter} className="h-7 text-xs gap-1 border-primary/30 text-primary hover:bg-primary/10">
                  <Plus className="w-3 h-3" /> 添加角色
                </Button>
              </div>

              {characters.length === 0 && (
                <div className="rounded-md border border-dashed border-border/60 p-3 text-center text-xs text-muted-foreground/60">
                  暂无角色 — 点击"添加角色"为画面中的人物单独设定提示词
                </div>
              )}

              {characters.map((char, idx) => (
                <div key={char.id} className="rounded-md border border-border/60 bg-background/30 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 bg-primary/5 border-b border-border/40">
                    <span className="text-xs font-medium text-primary/80 flex items-center gap-1.5">
                      <User className="w-3 h-3" /> 角色 {idx + 1}
                    </span>
                    <button type="button" onClick={() => removeCharacter(char.id)} className="text-muted-foreground/50 hover:text-destructive transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="p-3 space-y-2.5">
                    <div className="space-y-1">
                      <Label className="text-xs text-primary/70">正向提示词</Label>
                      <Textarea value={char.prompt} onChange={e => updateCharacter(char.id, "prompt", e.target.value)} placeholder="1girl, long red hair, blue eyes, school uniform..." className="min-h-[60px] resize-none font-mono text-xs leading-relaxed bg-background/50" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-destructive/70">反向提示词</Label>
                      <Textarea value={char.negativePrompt} onChange={e => updateCharacter(char.id, "negativePrompt", e.target.value)} placeholder="该角色不想要的特征（可留空）..." className="min-h-[45px] resize-none font-mono text-xs leading-relaxed bg-background/50" />
                    </div>

                    {/* Precise Reference per character */}
                    <div className="space-y-2 pt-1">
                      <Label className="text-xs text-muted-foreground flex items-center gap-1">
                        <ImagePlus className="w-3 h-3" />
                        精准参考图（Precise Reference）
                      </Label>
                      {charRefPreviewUrls[char.id] ? (
                        <div className="flex gap-3 items-start">
                          <div className="relative shrink-0">
                            <img src={charRefPreviewUrls[char.id]} alt="ref" className="w-16 h-16 object-cover rounded-md border border-border/60" />
                            <button type="button" onClick={() => removeCharRef(char.id)} className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-destructive text-white flex items-center justify-center text-[10px] leading-none">✕</button>
                          </div>
                          <div className="flex-1 space-y-2">
                            <div>
                              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                                <span>参考强度</span>
                                <span className="font-mono">{char.referenceStrength.toFixed(2)}</span>
                              </div>
                              <Slider min={0} max={1} step={0.05} value={[char.referenceStrength]} onValueChange={v => updateCharacter(char.id, "referenceStrength", v[0])} />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <label className="flex items-center gap-2 cursor-pointer rounded-md border border-dashed border-border/50 px-3 py-2 text-xs text-muted-foreground/70 hover:border-primary/40 hover:text-primary/70 transition-colors">
                          <ImagePlus className="w-3.5 h-3.5" />
                          上传角色参考图
                          <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleCharRefUpload(char.id, e.target.files[0])} />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ── Vibe Transfer ── */}
            <div className="space-y-3 pt-2 border-t border-border/50">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <Repeat2 className="w-3.5 h-3.5 text-violet-400" />
                    氛围迁移（Vibe Transfer）
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">上传参考图，迁移画风 / 氛围 / 色调</p>
                </div>
                <label className="cursor-pointer">
                  <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/40 text-violet-400 hover:bg-violet-400/10 transition-colors px-2 h-7 text-xs font-medium">
                    <Plus className="w-3 h-3" /> 添加参考图
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleVibeUpload(e.target.files[0])} />
                </label>
              </div>

              {vibes.length === 0 && (
                <div className="rounded-md border border-dashed border-border/60 p-3 text-center text-xs text-muted-foreground/60">
                  暂无参考图 — 上传图片让模型提取画风和氛围
                </div>
              )}

              {vibes.map((vibe, idx) => (
                <div key={vibe.id} className="rounded-md border border-violet-500/20 bg-violet-500/5 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-violet-500/10">
                    <span className="text-xs font-medium text-violet-400/90 flex items-center gap-1.5">
                      <Repeat2 className="w-3 h-3" /> 参考图 {idx + 1}
                    </span>
                    <button type="button" onClick={() => removeVibe(vibe.id)} className="text-muted-foreground/50 hover:text-destructive transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="p-3 flex gap-3 items-start">
                    <img src={vibePreviewUrls[vibe.id]} alt="vibe ref" className="w-20 h-20 object-cover rounded-md border border-border/40 shrink-0" />
                    <div className="flex-1 space-y-3">
                      <div>
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span>信息提取量</span>
                          <span className="font-mono">{vibe.infoExtracted.toFixed(2)}</span>
                        </div>
                        <Slider min={0} max={1} step={0.05} value={[vibe.infoExtracted]} onValueChange={v => updateVibe(vibe.id, "infoExtracted", v[0])} />
                        <p className="text-[10px] text-muted-foreground/50 mt-1">低=精准风格，高=广泛影响</p>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span>影响强度</span>
                          <span className="font-mono">{vibe.strength.toFixed(2)}</span>
                        </div>
                        <Slider min={0} max={1} step={0.05} value={[vibe.strength]} onValueChange={v => updateVibe(vibe.id, "strength", v[0])} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ── Dimensions ── */}
            <div className="space-y-3 pt-2 border-t border-border/50">
              <div className="flex items-center justify-between">
                <Label className="text-muted-foreground">分辨率</Label>
                <span className="text-xs font-mono bg-secondary px-2 py-1 rounded-md text-secondary-foreground">
                  {watch("width")} × {watch("height")}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { l: "竖版", w: 832, h: 1216 },
                  { l: "横版", w: 1216, h: 832 },
                  { l: "正方", w: 1024, h: 1024 },
                  { l: "超宽", w: 1600, h: 640 },
                ].map(dim => (
                  <Button key={dim.l} type="button" variant={watch("width") === dim.w && watch("height") === dim.h ? "default" : "outline"} size="sm" onClick={() => setSize(dim.w, dim.h)} className="text-xs h-7">
                    {dim.l}
                  </Button>
                ))}
              </div>
            </div>

            {/* ── Sliders ── */}
            <div className="space-y-5 pt-2 border-t border-border/50">
              <FormField control={form.control} name="steps" render={({ field }) => (
                <FormItem>
                  <div className="flex justify-between items-center pb-2">
                    <FormLabel className="text-muted-foreground">步数 (Steps)</FormLabel>
                    <span className="text-xs font-mono">{field.value}</span>
                  </div>
                  <FormControl>
                    <Slider min={1} max={50} step={1} value={[field.value]} onValueChange={v => field.onChange(v[0])} className="py-1" />
                  </FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="scale" render={({ field }) => (
                <FormItem>
                  <div className="flex justify-between items-center pb-2">
                    <FormLabel className="text-muted-foreground">提示词相关性 (CFG Scale)</FormLabel>
                    <span className="text-xs font-mono">{field.value}</span>
                  </div>
                  <FormControl>
                    <Slider min={1} max={10} step={0.1} value={[field.value]} onValueChange={v => field.onChange(v[0])} className="py-1" />
                  </FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="seed" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground">随机种子 (Seed) — -1 为每次随机</FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value))} className="font-mono text-sm bg-background/50" />
                    </FormControl>
                    <Button type="button" variant="secondary" onClick={() => field.onChange(-1)} title="设为随机 (-1)">
                      <RefreshCw className="w-4 h-4" />
                    </Button>
                  </div>
                </FormItem>
              )} />
            </div>

            {/* ── Advanced ── */}
            <div className="space-y-4 pt-4 border-t border-border/50">
              <FormField control={form.control} name="qualityToggle" render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-3 border border-border/50 bg-background/30">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>自动添加质量标签</FormLabel>
                    <p className="text-xs text-muted-foreground">在提示词开头自动追加官方推荐的质量增强标签</p>
                  </div>
                </FormItem>
              )} />

              <FormField control={form.control} name="ucPreset" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground">负面内容预设 (UC Preset)</FormLabel>
                  <p className="text-xs text-muted-foreground -mt-1 mb-1">控制自动追加到反向提示词的过滤强度</p>
                  <Select onValueChange={v => field.onChange(parseInt(v))} value={String(field.value ?? 0)}>
                    <FormControl>
                      <SelectTrigger className="bg-background/50"><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="0">Heavy（严格过滤，推荐）</SelectItem>
                      <SelectItem value="1">Light（轻度过滤）</SelectItem>
                      <SelectItem value="2">Human Focus（专注人物）</SelectItem>
                      <SelectItem value="3">None（无预设）</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />

              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="smea" render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-md p-3 border border-border/50 bg-background/30">
                    <FormLabel className="text-sm">SMEA</FormLabel>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="smeaDyn" render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-md p-3 border border-border/50 bg-background/30">
                    <FormLabel className="text-sm">SMEA Dyn</FormLabel>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full text-base font-semibold shadow-lg shadow-primary/20 h-14" disabled={isGenerating}>
              {isGenerating ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" />生成中...</>
              ) : (
                <><Wand2 className="w-5 h-5 mr-2" />开始生成</>
              )}
            </Button>
          </form>
        </Form>
      </aside>

      {/* ── Right Panel ─────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col h-screen bg-black/40 relative">
        <div className="flex-1 flex items-center justify-center p-8 relative">
          <div className="absolute inset-0 pointer-events-none opacity-20 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/30 via-background to-background mix-blend-screen" />

          {currentImage ? (
            <div className="relative group max-h-full max-w-full rounded-md border border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-500">
              <img src={`data:image/png;base64,${currentImage}`} alt="Generated result" className="object-contain max-h-[calc(100vh-200px)] max-w-full" />
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                <Button size="lg" variant="secondary" className="rounded-full shadow-xl" onClick={() => handleDownload(currentImage, history[0]?.seed || 0)}>
                  <Download className="w-5 h-5 mr-2" />下载高质量图片
                </Button>
              </div>
            </div>
          ) : isGenerating ? (
            <div className="flex flex-col items-center justify-center text-primary/60 animate-pulse">
              <div className="w-32 h-32 rounded-2xl border-2 border-dashed border-primary/40 flex items-center justify-center mb-6 relative">
                <Loader2 className="w-10 h-10 animate-spin absolute" />
                <div className="absolute inset-0 bg-primary/10 animate-ping rounded-xl" />
              </div>
              <p className="text-lg tracking-widest font-light">解析潜空间中...</p>
            </div>
          ) : (
            <div className="text-muted-foreground/50 flex flex-col items-center">
              <div className="w-24 h-24 mb-6 rounded-full bg-white/5 flex items-center justify-center">
                <Wand2 className="w-8 h-8 opacity-50" />
              </div>
              <p className="text-lg font-light tracking-wide">等待生成指令</p>
            </div>
          )}
        </div>

        {history.length > 0 && (
          <div className="h-40 border-t border-white/5 bg-background/80 backdrop-blur-md px-6 py-4 flex flex-col gap-3 shrink-0">
            <div className="flex items-center text-xs font-medium text-muted-foreground uppercase tracking-wider">
              <History className="w-3 h-3 mr-1.5" /> 生成历史
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
              {history.map((item) => (
                <button key={item.id} onClick={() => setCurrentImage(item.imageBase64)}
                  className={`relative shrink-0 rounded-md overflow-hidden aspect-square h-20 transition-all ${currentImage === item.imageBase64 ? "ring-2 ring-primary ring-offset-2 ring-offset-background scale-105" : "opacity-60 hover:opacity-100 hover:scale-105"}`}>
                  <img src={`data:image/png;base64,${item.imageBase64}`} alt={`History ${item.seed}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
