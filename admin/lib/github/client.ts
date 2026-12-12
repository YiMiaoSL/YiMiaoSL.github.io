import { env } from "@/lib/env";

export type GitHubFile = { content: string; sha: string; path: string };
export type WorkflowRun = {
  id: number;
  name: string;
  status: string | null;
  conclusion: string | null;
  html_url: string;
  created_at: string;
  updated_at: string;
};

export class GitHubError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
    this.name = "GitHubError";
  }
}

function assertContentPath(path: string) {
  if (!path.startsWith("site/") || path.includes("..") || path.includes("\\") || /[\u0000-\u001f]/.test(path)) {
    throw new GitHubError("非法内容路径。", 400);
  }
}

export class GitHubClient {
  constructor(private token: string) {}

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`https://api.github.com${path}`, {
        ...init,
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
          "User-Agent": "YiMiaoSL-Content-Admin",
          "X-GitHub-Api-Version": "2022-11-28",
          ...init.headers,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new GitHubError("连接 GitHub 超时或网络不可用，请稍后重试。", 502);
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null) as { message?: string } | null;
      const detail = body?.message ? `：${body.message}` : "";
      const status = response.status === 409 || response.status === 422 ? 409 : response.status;
      throw new GitHubError(`GitHub 请求失败（${response.status}）${detail}`, status);
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  }

  async getFile(path: string): Promise<GitHubFile | null> {
    assertContentPath(path);
    try {
      const data = await this.request<{ content: string; sha: string; path: string; type: string }>(
        `/repos/${env.owner}/${env.repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(env.branch)}`,
      );
      if (data.type !== "file") throw new GitHubError("目标不是文件。", 400);
      return { content: Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf8"), sha: data.sha, path: data.path };
    } catch (error) {
      if (error instanceof GitHubError && error.status === 404) return null;
      throw error;
    }
  }

  async listFiles(path: string): Promise<string[]> {
    assertContentPath(path);
    try {
      const data = await this.request<Array<{ type: string; name: string }>>(
        `/repos/${env.owner}/${env.repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(env.branch)}`,
      );
      return data.filter((item) => item.type === "file").map((item) => item.name);
    } catch (error) {
      if (error instanceof GitHubError && error.status === 404) return [];
      throw error;
    }
  }

  async putFile(path: string, content: string, message: string, sha?: string): Promise<GitHubFile> {
    assertContentPath(path);
    const data = await this.request<{ content: { path: string; sha: string } }>(
      `/repos/${env.owner}/${env.repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`,
      {
        method: "PUT",
        body: JSON.stringify({
          message,
          content: Buffer.from(content, "utf8").toString("base64"),
          branch: env.branch,
          ...(sha ? { sha } : {}),
        }),
      },
    );
    return { content, sha: data.content.sha, path: data.content.path };
  }

  async deleteFile(path: string, sha: string, message: string) {
    assertContentPath(path);
    await this.request(`/repos/${env.owner}/${env.repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, {
      method: "DELETE",
      body: JSON.stringify({ message, sha, branch: env.branch }),
    });
  }

  async dispatchPublish() {
    await this.request(`/repos/${env.owner}/${env.repo}/actions/workflows/deploy.yml/dispatches`, {
      method: "POST",
      body: JSON.stringify({ ref: env.branch }),
    });
  }

  async workflowRuns(): Promise<WorkflowRun[]> {
    const data = await this.request<{ workflow_runs: WorkflowRun[] }>(
      `/repos/${env.owner}/${env.repo}/actions/runs?per_page=6&branch=${encodeURIComponent(env.branch)}`,
    );
    return data.workflow_runs;
  }

  async graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const data = await this.request<{ data?: T; errors?: Array<{ message: string }> }>("/graphql", {
      method: "POST",
      body: JSON.stringify({ query, variables }),
    });
    if (data.errors?.length) throw new GitHubError(`GitHub GraphQL 错误：${data.errors[0].message}`, 400);
    if (!data.data) throw new GitHubError("GitHub 未返回评论数据。", 502);
    return data.data;
  }
}
