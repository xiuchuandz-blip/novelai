import React, { useState, useEffect, useRef } from "react";
import { useForm, Controller } from "react-hook-form";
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
import { Download, Sparkles, Loader2, RefreshCw, Wand2, History } from "lucide-react";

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

interface HistoryItem {
  id: string;
  imageBase64: string;
  prompt: string;
  seed: number;
  timestamp: number;
}

export default function Home() {
  const { toast } = useToast();
  const [apiKey, setApiKey] = useLocalStorage<string>("novelai_api_key", "");
  const [history, setHistory] = useLocalStorage<HistoryItem[]>("novelai_history", []);
  const [currentImage, setCurrentImage] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      apiKey: apiKey,
      model: "nai-diffusion-4-5",
      prompt: "masterpiece, best quality, 1girl, solo, highly detailed",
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
    if (currentApiKey !== apiKey) {
      setApiKey(currentApiKey);
    }
  }, [currentApiKey, apiKey, setApiKey]);

  const generateImage = useGenerateImage();
  const mutateFnRef = useRef(generateImage.mutate);
  mutateFnRef.current = generateImage.mutate;

  const onSubmit = (data: FormValues) => {
    // If seed is -1, generate a random positive 32-bit integer
    const finalSeed = data.seed === -1 ? Math.floor(Math.random() * 4294967295) : data.seed;
    
    const payload = {
      ...data,
      seed: finalSeed,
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
        
        setHistory(prev => {
          const next = [newHistoryItem, ...prev].slice(0, 10);
          return next;
        });
        
        toast({
          title: "生成成功",
          description: `种子: ${res.seed}`,
        });
      },
      onError: (err) => {
        const apiMsg = (err.data as { error?: string } | null)?.error;
        const description = apiMsg || err.message || "网络错误或参数不正确";
        toast({
          variant: "destructive",
          title: "生成失败",
          description,
        });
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

  const setSize = (w: number, h: number) => {
    setValue("width", w);
    setValue("height", h);
  };

  const isGenerating = generateImage.isPending;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row overflow-hidden font-sans">
      {/* Left Sidebar: Controls */}
      <aside className="w-full md:w-[400px] lg:w-[460px] h-screen overflow-y-auto border-r border-border bg-card/50 backdrop-blur flex-shrink-0 p-6 space-y-8 scrollbar-hide">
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
            
            {/* Global Settings */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="apiKey"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-muted-foreground">API 密钥</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="sk-..." className="font-mono text-sm bg-background/50" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="model"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-muted-foreground">模型</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-background/50">
                            <SelectValue placeholder="选择模型" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="nai-diffusion-4-5">V4.5 Full（最新推荐）</SelectItem>
                          <SelectItem value="nai-diffusion-4-5-curated">V4.5 Curated（精选，推荐流式）</SelectItem>
                          <SelectItem value="nai-diffusion-4-full">V4 Full（旧版）</SelectItem>
                          <SelectItem value="nai-diffusion-4-curated-preview">V4 Curated（旧版精选）</SelectItem>
                          <SelectItem value="nai-diffusion-3">V3 Anime（旧版）</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="sampler"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-muted-foreground">采样器</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-background/50">
                            <SelectValue placeholder="选择采样器" />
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
                  )}
                />

                <FormField
                  control={form.control}
                  name="noiseSchedule"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-muted-foreground">噪声调度</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-background/50">
                            <SelectValue placeholder="选择噪声调度" />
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
                  )}
                />
              </div>
            </div>

            {/* Prompts */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="prompt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-primary/90 flex items-center justify-between">
                      正向提示词
                    </FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="描述你想要生成的画面..." 
                        className="min-h-[120px] resize-none font-mono text-sm leading-relaxed bg-background/50"
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="negativePrompt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-destructive/80">反向提示词</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="描述你不想要的元素..." 
                        className="min-h-[80px] resize-none font-mono text-sm leading-relaxed bg-background/50"
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Dimensions */}
            <div className="space-y-3">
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
                  <Button
                    key={dim.l}
                    type="button"
                    variant={watch("width") === dim.w && watch("height") === dim.h ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSize(dim.w, dim.h)}
                    className="text-xs h-7"
                  >
                    {dim.l}
                  </Button>
                ))}
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-6 pt-2 border-t border-border/50">
              <FormField
                control={form.control}
                name="steps"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex justify-between items-center pb-2">
                      <FormLabel className="text-muted-foreground">步数 (Steps)</FormLabel>
                      <span className="text-xs font-mono">{field.value}</span>
                    </div>
                    <FormControl>
                      <Slider
                        min={1}
                        max={50}
                        step={1}
                        value={[field.value]}
                        onValueChange={(v) => field.onChange(v[0])}
                        className="py-1"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="scale"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex justify-between items-center pb-2">
                      <FormLabel className="text-muted-foreground">提示词相关性 (CFG Scale)</FormLabel>
                      <span className="text-xs font-mono">{field.value}</span>
                    </div>
                    <FormControl>
                      <Slider
                        min={1}
                        max={10}
                        step={0.1}
                        value={[field.value]}
                        onValueChange={(v) => field.onChange(v[0])}
                        className="py-1"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="seed"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-muted-foreground">随机种子 (Seed)</FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input 
                          type="number" 
                          {...field} 
                          onChange={e => field.onChange(parseInt(e.target.value))}
                          className="font-mono text-sm bg-background/50" 
                        />
                      </FormControl>
                      <Button 
                        type="button" 
                        variant="secondary" 
                        onClick={() => field.onChange(-1)}
                        title="设为随机 (-1)"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </Button>
                    </div>
                  </FormItem>
                )}
              />
            </div>

            {/* Advanced Checkboxes */}
            <div className="space-y-4 pt-4 border-t border-border/50">
              <FormField
                control={form.control}
                name="qualityToggle"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-3 border border-border/50 bg-background/30">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>自动添加质量标签</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        在提示词开头自动追加官方推荐的质量增强标签
                      </p>
                    </div>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="ucPreset"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-muted-foreground">负面内容预设 (UC Preset)</FormLabel>
                    <p className="text-xs text-muted-foreground -mt-1 mb-1">控制自动追加到反向提示词的过滤强度</p>
                    <Select
                      onValueChange={(v) => field.onChange(parseInt(v))}
                      value={String(field.value ?? 0)}
                    >
                      <FormControl>
                        <SelectTrigger className="bg-background/50">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="0">Heavy（严格过滤，推荐）</SelectItem>
                        <SelectItem value="1">Light（轻度过滤）</SelectItem>
                        <SelectItem value="2">Human Focus（专注人物）</SelectItem>
                        <SelectItem value="3">None（无预设）</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="smea"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-md p-3 border border-border/50 bg-background/30">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">SMEA</FormLabel>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="smeaDyn"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-md p-3 border border-border/50 bg-background/30">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">SMEA Dyn</FormLabel>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <Button 
              type="submit" 
              size="lg" 
              className="w-full text-base font-semibold shadow-lg shadow-primary/20 h-14"
              disabled={isGenerating}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  生成中...
                </>
              ) : (
                <>
                  <Wand2 className="w-5 h-5 mr-2" />
                  开始生成
                </>
              )}
            </Button>
          </form>
        </Form>
      </aside>

      {/* Right Content Area: Viewer & History */}
      <main className="flex-1 flex flex-col h-screen bg-black/40 relative">
        
        {/* Main Image Viewer */}
        <div className="flex-1 flex items-center justify-center p-8 relative">
          <div className="absolute inset-0 pointer-events-none opacity-20 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/30 via-background to-background mix-blend-screen" />
          
          {currentImage ? (
            <div className="relative group max-h-full max-w-full rounded-md border border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-500">
              <img 
                src={`data:image/png;base64,${currentImage}`} 
                alt="Generated result" 
                className="object-contain max-h-[calc(100vh-200px)] max-w-full"
              />
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                <Button 
                  size="lg" 
                  variant="secondary" 
                  className="rounded-full shadow-xl"
                  onClick={() => handleDownload(currentImage, history[0]?.seed || 0)}
                >
                  <Download className="w-5 h-5 mr-2" />
                  下载高质量图片
                </Button>
              </div>
            </div>
          ) : isGenerating ? (
            <div className="flex flex-col items-center justify-center text-primary/60 animate-pulse">
              <div className="w-32 h-32 rounded-2xl border-2 border-dashed border-primary/40 flex items-center justify-center mb-6 relative">
                <Loader2 className="w-10 h-10 animate-spin absolute" />
                <div className="absolute inset-0 bg-primary/10 animate-ping rounded-xl"></div>
              </div>
              <p className="text-lg tracking-widest font-light">解析空间潜空间中...</p>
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

        {/* History Gallery */}
        {history.length > 0 && (
          <div className="h-40 border-t border-white/5 bg-background/80 backdrop-blur-md px-6 py-4 flex flex-col gap-3 shrink-0">
            <div className="flex items-center text-xs font-medium text-muted-foreground uppercase tracking-wider">
              <History className="w-3 h-3 mr-1.5" />
              生成历史
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
              {history.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setCurrentImage(item.imageBase64)}
                  className={`relative shrink-0 rounded-md overflow-hidden aspect-square h-20 transition-all ${
                    currentImage === item.imageBase64 
                      ? "ring-2 ring-primary ring-offset-2 ring-offset-background scale-105" 
                      : "opacity-60 hover:opacity-100 hover:scale-105"
                  }`}
                >
                  <img 
                    src={`data:image/png;base64,${item.imageBase64}`} 
                    alt={`History ${item.seed}`} 
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
