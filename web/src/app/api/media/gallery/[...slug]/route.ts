import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { GALLERY_DIR, MODULES_DIR, safeJoin } from "@/lib/paths";

const MIME: Record<string, string> = {
  ".gif": "image/gif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  if (!slug || !slug.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let filePath: string | null = null;
  if (slug[0] === "mod_commerce") {
    filePath = safeJoin(path.join(MODULES_DIR, "commerce", "gallery"), ...slug.slice(1));
  } else if (slug[0] === "mod_store_visit") {
    filePath = safeJoin(path.join(MODULES_DIR, "store_visit", "gallery"), ...slug.slice(1));
  } else {
    filePath = safeJoin(GALLERY_DIR, ...slug);
  }

  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const buf = fs.readFileSync(filePath);
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
