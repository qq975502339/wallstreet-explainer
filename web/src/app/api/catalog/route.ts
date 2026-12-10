import { NextResponse } from "next/server";
import { getCatalog } from "@/lib/catalog";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const fresh = url.searchParams.get("fresh") === "1";
  return NextResponse.json(getCatalog(fresh));
}
