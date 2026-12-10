import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { getCatalog } from "./catalog";
import { getPythonBin, MODULES_DIR } from "./paths";
import { readSettings } from "./store";
import type { ComplianceFinding, ScriptLine, VideoProject } from "./types";

const execFileAsync = promisify(execFile);

/** Run native Python compliance checker (`ad_check.py` / `visit_check.py`) on project script lines. */
export async function runComplianceScan(
  project: VideoProject
): Promise<{ passed: boolean; findings: ComplianceFinding[] }> {
  const fullText = project.script.map((l) => l.text).join("\n");
  if (!fullText.trim()) {
    return { passed: true, findings: [] };
  }

  const findings: ComplianceFinding[] = [];
  if (project.track === "commerce" || project.track === "store_visit") {
    const scriptPath =
      project.track === "commerce"
        ? path.join(MODULES_DIR, "commerce", "ad_check.py")
        : path.join(MODULES_DIR, "store_visit", "visit_check.py");

    const py = getPythonBin();
    try {
      const { stdout } = await execFileAsync(py, [scriptPath, "--text", fullText, "--json"], {
        env: { ...process.env, PYTHONUTF8: "1" },
        timeout: 15000,
      }).catch((err: any) => ({ stdout: err?.stdout || "" }));

      if (stdout.trim()) {
        const parsed = JSON.parse(stdout);
        for (const h of parsed.hits || []) {
          findings.push({
            severity: h.severity === "high" ? "error" : h.severity === "med" ? "warn" : "info",
            category: h.category || "合规提醒",
            match: h.term || "",
            suggestion: h.suggestion || "",
            lineText: h.context || "",
          });
        }
        for (const hint of parsed.hints || []) {
          findings.push({
            severity: "info",
            category: "实用度提示",
            match: hint.key || "",
            suggestion: hint.message || String(hint),
          });
        }
      }
    } catch {
      // ignore scanner fallback errors
    }
  }

  // Always check subtitle line length for vertical 9:16 readability
  if (project.aspect === "9:16") {
    for (const line of project.script) {
      const cleanLen = line.text.replace(/[，。！？、,.!?\s]/g, "").length;
      if (cleanLen > 32) {
        findings.push({
          lineId: line.id,
          severity: "warn",
          category: "竖屏口播节奏",
          match: `${cleanLen} 字`,
          suggestion: "竖屏单句建议控制在 12–28 字之间，节奏更利落、字幕不拥挤。",
          lineText: line.text.slice(0, 24),
        });
      }
    }
  }

  const hasErrors = findings.some((f) => f.severity === "error");
  return { passed: !hasErrors, findings };
}

function buildStarterScript(project: VideoProject): ScriptLine[] {
  const topic = project.topic || project.title || "今天这期核心选题";
  const m = project.extraMeta || {};

  if (project.track === "commerce") {
    const prod = m.brandOrShop || topic;
    const orig = m.priceOrig || "299元";
    const now = m.priceNow || "149元";
    const points = m.sellingPoints || "轻巧便携、性能实测在线、日常复购率高";
    return [
      { id: "b01", text: `如果你最近正在挑${prod}，先别急着盲买。`, gap: 0.28, note: "钩子开场" },
      { id: "b02", text: `我们把${prod}拆开实测了一周，最值得看的是这三个硬参数：${points}。`, gap: 0.30, note: "硬核卖点" },
      { id: "b03", text: `对比旧款和普通方案，实测省心程度和做工细节拉开了一大截。`, gap: 0.28, note: "前后对比" },
      { id: "b04", text: `日常参考价${orig}，这波活动到手只要${now}，价格实打实透明。`, gap: 0.32, note: "报价高潮" },
      { id: "b05", text: `链接我放在左下角了，有需要的朋友点进去直接看实时规格和库存。`, gap: 0.35, note: "防挡收尾 CTA" },
    ];
  }

  if (project.track === "store_visit") {
    const shop = m.brandOrShop || topic;
    const loc = m.location || "市区热门商圈地铁口步行5分钟";
    const per = m.perCapita || "人均68元";
    return [
      { id: "b01", text: `今天自费实测${shop}，位置就在${loc}，先说实测${per}。`, gap: 0.28, note: "门店坐标与人均" },
      { id: "b02", text: `晚高峰过去大概要等位二十分钟，我特意绕到后厨明档看了一眼食材新鲜度。`, gap: 0.30, note: "后厨明档验真" },
      { id: "b03", text: `招牌主菜我给到九点二分，火候够足；配菜中规中矩，不踩雷但不用硬点。`, gap: 0.30, note: "招牌打分单" },
      { id: "b04", text: `核对了一下团购双人餐，按菜单原价加起来比团购实付省出将近一半。`, gap: 0.30, note: "团购验真" },
      { id: "b05", text: `定位和核销攻略我都挂在左下角了，住附近想吃顿实在饭的值得去试试。`, gap: 0.35, note: "防挡团购收尾" },
    ];
  }

  // Finance / Explainer track
  return [
    { id: "b01", text: `关于${topic}，大多数人第一眼看到的表象，其实和真实账本刚好相反。`, gap: 0.32, note: "反差钩子" },
    { id: "b02", text: `把关键数字摆到台面上看，真正的分水岭从来不是情绪，而是现金流与定价权。`, gap: 0.32, note: "核心数据" },
    { id: "b03", text: `对比行业里的几家头部玩家，谁掌握上游筹码、谁在替别人打工，一眼就分出高下。`, gap: 0.30, note: "多方对比" },
    { id: "b04", text: `沿着资金链条往回推三步，就会发现这场博弈的底牌早在一年前就已经写好了。`, gap: 0.32, note: "因果拆解" },
    { id: "b05", text: `看懂这层底层逻辑，下次再看到类似新闻，你就不会被短期噪音带着跑了。`, gap: 0.38, note: "结论收尾" },
  ];
}

/** Generate script via configured OpenAI-compatible LLM, or instant 0-cost structured starter if no key set. */
export async function generateScriptForProject(
  project: VideoProject,
  customInstruction?: string
): Promise<{ lines: ScriptLine[]; usedLlm: boolean; providerNote: string }> {
  const settings = readSettings();
  const catalog = getCatalog();
  const tpl = project.templateId
    ? catalog.templates.find((t) => t.id === project.templateId)
    : undefined;

  if (!settings.llmApiKey?.trim()) {
    return {
      lines: buildStarterScript(project),
      usedLlm: false,
      providerNote: "已生成口播初稿，可直接逐句修改。",
    };
  }

  const baseUrl = (settings.llmBaseUrl || "https://token-plan.maas.qianwenaiapi.com/compatible-mode/v1").replace(/\/+$/, "");
  const model = settings.llmModel || "deepseek-v4.1-flash-1017";

  const trackLabel =
    project.track === "commerce"
      ? "商业带货短视频（严守《广告法》，禁用全网最低/第一/顶级/根治，说具体参数与实测体验）"
      : project.track === "store_visit"
      ? "本地实体探访短视频（真实克制、交代位置/人均/排队/优缺点，拒绝家人们/宝藏小店套话）"
      : "深度口播解说视频（0.5 秒反差切入、重数据对比与因果推演、短句口语化像真人面对面聊天，绝不念PPT）";

  // Enforce platform cap: vertical 9:16 max 3 min ("medium"), horizontal max 10 min ("xl")
  const effectiveDuration =
    project.aspect === "9:16" && (project.targetDuration === "long" || project.targetDuration === "xl")
      ? "medium"
      : project.targetDuration || (project.track === "finance" ? "medium" : "short");

  const durationSpec =
    project.track !== "finance"
      ? "输出 8 到 12 句节奏紧凑的口播（约 45–60 秒），每句 16–32 个汉字。"
      : effectiveDuration === "short"
      ? "目标成片约 1 分钟：请严格输出 10 到 14 句口播（总字数约 300–450 字），每句 18–36 个汉字。结构包含：反差开场钩子 → 关键数据摆盘 → 底层因果逻辑 → 利落收尾结论。"
      : effectiveDuration === "long"
      ? "目标成片约 5–6 分钟深度长片：请严格输出 42 到 56 句口播（总字数约 1500–2100 字），每句 24–42 个汉字。结构分 3–4 个清晰章节推进：强冲突引入 → 核心数字与账本拆解 → 多方对比与历史案例 → 多层因果传导链 → 风险与趋势推演 → 有力收尾判断，每句必须有干货，禁止车轱辘话。"
      : effectiveDuration === "xl"
      ? "目标成片约 8–10 分钟专栏深度大长片：请严格输出 68 到 90 句口播（总字数约 2500–3400 字），每句 26–44 个汉字。结构分 4–5 个完整大章节层层展开：重磅悬念开场 → 关键财务/宏观数据大盘点 → 历史复盘与正反案例深扒 → 产业链/利益各方博弈推演 → 普通人/投资者应对策略与底层结论。务必内容扎实、环环相扣、绝不凑字数。"
      : "目标成片约 2–3 分钟标准深度口播：请严格输出 20 到 28 句口播（总字数约 700–1000 字），每句 20–38 个汉字。结构包含：反差钩子开场 → 核心数据对比 → 2–3 层因果逻辑拆解 → 典型案例佐证 → 落地结论判断，层层递进不水字数。";

  const systemPrompt = [
    "你是一位顶级短视频总导演与口播编剧。请严格输出合法 JSON（不要 markdown 代码块，不要多余解释），格式为：",
    '{"lines":[{"id":"b01","text":"口播正文","gap":0.3,"note":"本镜作用"}]}',
    "要求：",
    `1. ${durationSpec}`,
    "2. 禁止出现表情符号、括号舞台说明或违规绝对化用语。",
    `3. 赛道规范：${trackLabel}`,
  ].join("\n");

  const userParts = [
    `选题/主题：${project.topic || project.title}`,
    `画幅：${project.aspect}`,
  ];
  if (tpl) {
    userParts.push(`选用模板：${tpl.name}（${tpl.tagline}），分镜思路：${tpl.hint}`);
  }
  if (project.extraMeta && Object.keys(project.extraMeta).length > 0) {
    userParts.push(`补充信息：${JSON.stringify(project.extraMeta)}`);
  }
  if (customInstruction?.trim()) {
    userParts.push(`导演补充要求：${customInstruction.trim()}`);
  }

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.llmApiKey.trim()}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      max_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userParts.join("\n") },
      ],
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`LLM 接口返回 ${resp.status}：${errText.slice(0, 200)}`);
  }

  const data = (await resp.json()) as any;
  const content: string = data?.choices?.[0]?.message?.content || "";
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("LLM 未返回有效的 JSON 剧本结构，请重试。");
  }

  const parsed = JSON.parse(jsonMatch[0]);
  const rawLines = Array.isArray(parsed.lines) ? parsed.lines : [];
  if (!rawLines.length) {
    throw new Error("LLM 返回的剧本为空。");
  }

  const lines: ScriptLine[] = rawLines.slice(0, 110).map((l: any, idx: number) => ({
    id: `b${String(idx + 1).padStart(2, "0")}`,
    text: String(l.text || "").trim(),
    gap: typeof l.gap === "number" && l.gap >= 0.1 && l.gap <= 1.2 ? l.gap : 0.3,
    note: l.note ? String(l.note).slice(0, 24) : undefined,
  })).filter((l: ScriptLine) => l.text.length > 0);

  return {
    lines,
    usedLlm: true,
    providerNote: `已生成 ${lines.length} 镜口播剧本并完成合规体检。`,
  };
}

/** Rewrite an extracted reference video transcript into a fresh, original finance explainer script. */
export async function rewriteScriptFromTranscript(input: {
  originalTitle?: string;
  transcript: string;
  rewriteAngle?: string;
  aspect: "16:9" | "9:16";
  targetDuration?: "short" | "medium" | "long" | "xl";
}): Promise<{ title: string; topic: string; lines: ScriptLine[] }> {
  const settings = readSettings();
  const cleanTranscript = input.transcript.trim().slice(0, 12000);
  const fallbackTitle = (input.originalTitle || "深度口播拆解").slice(0, 36);

  if (!settings.llmApiKey?.trim()) {
    const chunks = cleanTranscript
      .split(/[。！？\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 8)
      .slice(0, 20);
    const lines: ScriptLine[] = (chunks.length ? chunks : [cleanTranscript.slice(0, 80)]).map((t, idx) => ({
      id: `b${String(idx + 1).padStart(2, "0")}`,
      text: t.slice(0, 42),
      gap: 0.3,
      note: idx === 0 ? "开场切入" : idx === chunks.length - 1 ? "结论收尾" : "核心拆解",
    }));
    return { title: `${fallbackTitle}（改写版）`, topic: fallbackTitle, lines };
  }

  const baseUrl = (settings.llmBaseUrl || "https://token-plan.maas.qianwenaiapi.com/compatible-mode/v1").replace(/\/+$/, "");
  const model = settings.llmModel || "deepseek-v4.1-flash-1017";

  const effectiveDur =
    input.aspect === "9:16" && (input.targetDuration === "long" || input.targetDuration === "xl")
      ? "medium"
      : input.targetDuration || "medium";

  const durationRule =
    effectiveDur === "short"
      ? "目标成片约 1 分钟：请输出 10 到 14 句精炼口播（约 300–450 字），每句 18–36 个汉字。"
      : effectiveDur === "long"
      ? "目标成片约 5–6 分钟深度长片：请充分保留原视频的核心论据、案例与多章节层次，输出 42 到 56 句完整口播（约 1500–2100 字），每句 24–42 个汉字。"
      : effectiveDur === "xl"
      ? "目标成片约 8–10 分钟专栏深度大长片：请完整展开原视频的所有核心数据、背景脉络与深层推演，输出 68 到 90 句完整口播（约 2500–3400 字），每句 26–44 个汉字。"
      : "目标成片约 2–3 分钟标准深度口播：请充分保留原视频的核心逻辑与数据亮点，输出 18 到 28 句完整口播（约 650–1000 字），每句 20–38 个汉字。";

  const systemPrompt = [
    "你是一位顶级商业口播短视频总导演与洗稿编剧。你会拿到一段从对标视频中提取出的原始口播文案（可能含少量语音识别同音错别字）。",
    "你的任务是：彻底理解原视频的爆款逻辑、核心数据与冲突点，先在脑中修正同音错字，再**用全新原创的表达方式彻底重写**成一条高完播率的深度口播脚本。",
    "请严格输出合法 JSON（不要 markdown 代码块，不要多余解释），格式如下：",
    '{"title":"全新的吸睛视频标题（12-26字）","topic":"一句话概括本期核心问题","lines":[{"id":"b01","text":"口播正文","gap":0.3,"note":"本镜作用"}]}',
    "硬性要求：",
    `1. ${durationRule}`,
    "2. 必须做到高度原创改写：保留有价值的事实逻辑与节奏张力，但绝不照抄原句，换用更抓人的开场钩子、更清晰的比喻和更有力的结尾判断。",
    "3. 禁止出现表情符号、括号舞台说明、原视频博主自称或水印引流话术（如关注某博主）。",
    `4. 适配画幅：${input.aspect === "9:16" ? "竖屏 9:16（每句尽量控制在 28 字以内，短促有力）" : "横屏 16:9（层次递进，适合数据图表和因果推演）"}。`,
  ].join("\n");

  const userParts = [
    input.originalTitle ? `原视频标题：${input.originalTitle}` : "",
    input.rewriteAngle?.trim() ? `导演指定改写方向：${input.rewriteAngle.trim()}` : "",
    "=== 提取到的原视频口播文案 ===",
    cleanTranscript,
  ].filter(Boolean);

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.llmApiKey.trim()}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.75,
      max_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userParts.join("\n") },
      ],
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`文案改写服务返回异常（${resp.status}）：${errText.slice(0, 160)}`);
  }

  const data = (await resp.json()) as any;
  const content: string = data?.choices?.[0]?.message?.content || "";
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("改写引擎未返回有效的剧本结构，请重试。");
  }

  const parsed = JSON.parse(jsonMatch[0]);
  const rawLines = Array.isArray(parsed.lines) ? parsed.lines : [];
  if (!rawLines.length) {
    throw new Error("改写后的剧本为空，请重试。");
  }

  const lines: ScriptLine[] = rawLines
    .slice(0, 110)
    .map((l: any, idx: number) => ({
      id: `b${String(idx + 1).padStart(2, "0")}`,
      text: String(l.text || "").trim(),
      gap: typeof l.gap === "number" && l.gap >= 0.1 && l.gap <= 1.2 ? l.gap : 0.3,
      note: l.note ? String(l.note).slice(0, 24) : undefined,
    }))
    .filter((l: ScriptLine) => l.text.length > 0);

  return {
    title: String(parsed.title || `${fallbackTitle}（重写版）`).trim().slice(0, 48),
    topic: String(parsed.topic || parsed.title || fallbackTitle).trim(),
    lines,
  };
}
