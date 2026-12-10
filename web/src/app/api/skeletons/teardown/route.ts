import { spawn } from "node:child_process";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { getPythonBin, REPO_ROOT, SCRIPTS_DIR, STUDIO_DATA_DIR } from "@/lib/paths";

interface TeardownJob {
  status: "idle" | "running" | "done" | "error";
  skId?: string;
  name?: string;
  logs: string[];
  error?: string;
  startedAt?: string;
  finishedAt?: string;
}

let job: TeardownJob = { status: "idle", logs: [] };

export async function GET() {
  return NextResponse.json({ job });
}

export async function POST(req: Request) {
  if (job.status === "running") {
    return NextResponse.json({ error: "当前已有版式逆推任务在运行中，请稍候" }, { status: 409 });
  }

  const body = await req.json().catch(() => ({}));
  const urlsRaw = Array.isArray(body.urls)
    ? body.urls
    : String(body.url || "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
  const urls = urlsRaw.map((u: unknown) => String(u).trim()).filter((u: string) => /^https?:\/\//i.test(u));
  const skId = String(body.id || "").trim().toUpperCase();
  const name = String(body.name || "").trim();
  const topics = String(body.topics || "财经,商业").trim();

  if (!urls.length) {
    return NextResponse.json({ error: "请粘贴至少 1 条 B站 或 YouTube 对标视频链接" }, { status: 400 });
  }
  if (!/^K\d{2,3}$/.test(skId)) {
    return NextResponse.json({ error: "版式编号格式应为 K05 / K06 这样的两位或三位编号" }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: "请填写新版式名称（例如：科技评测极简风）" }, { status: 400 });
  }

  const outDir = path.join(STUDIO_DATA_DIR, "teardown", skId);
  const args = [
    path.join(SCRIPTS_DIR, "teardown_skeleton.py"),
    "--id",
    skId,
    "--name",
    name,
    "--topics",
    topics,
    "--out",
    outDir,
    "--merge",
    ...urls.slice(0, 3),
  ];

  job = {
    status: "running",
    skId,
    name,
    logs: [`开始下载并逆推对标视频（${urls.length} 条）→ ${skId} ${name}`],
    startedAt: new Date().toISOString(),
  };

  const child = spawn(getPythonBin(), args, {
    cwd: REPO_ROOT,
    env: { ...process.env, PYTHONUTF8: "1" },
    windowsHide: true,
  });

  const pushLines = (chunk: Buffer) => {
    for (const ln of chunk.toString("utf8").split(/\r?\n/)) {
      const t = ln.trim();
      if (t) job.logs = [...job.logs.slice(-50), t];
    }
  };
  child.stdout.on("data", pushLines);
  child.stderr.on("data", pushLines);
  child.on("close", (code) => {
    job.finishedAt = new Date().toISOString();
    if (code === 0) {
      getCatalog(true); // refresh cached skeletons
      job.status = "done";
      job.logs = [...job.logs, `逆推完成并已写入版式库：${skId} ${name}`];
    } else {
      job.status = "error";
      job.error = job.logs.slice(-3).join("\n") || `逆推进程退出码 ${code}`;
    }
  });

  return NextResponse.json({ job }, { status: 202 });
}
