import { NextResponse } from "next/server";
import { jsonError, requireMutation, requireSession } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { readSeriesFile, writeSeriesFile, type SeriesItem } from "@/lib/content/series";

export async function GET() {
  const auth = await requireSession();
  if (auth.response) return auth.response;
  try {
    const result = await readSeriesFile(new GitHubClient(auth.session.token));
    return NextResponse.json({ series: result.series });
  } catch (error) {
    return jsonError(error, "合集加载失败。");
  }
}

export async function PUT(request: Request) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    const body = await request.json() as { series?: SeriesItem[] };
    const result = await writeSeriesFile(new GitHubClient(auth.session.token), body.series ?? []);
    return NextResponse.json({ series: result.series });
  } catch (error) {
    return jsonError(error, "合集保存失败。");
  }
}
