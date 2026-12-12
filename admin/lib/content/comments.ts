import { GitHubClient } from "@/lib/github/client";
import { env } from "@/lib/env";

export type CommentItem = {
  id: string;
  body: string;
  author: string;
  avatarUrl: string;
  createdAt: string;
  url: string;
  discussionTitle: string;
  discussionUrl: string;
};

type DiscussionResult = {
  repository: {
    discussions: {
      nodes: Array<{
        title: string;
        url: string;
        comments: { nodes: Array<{ id: string; body: string; author: { login: string; avatarUrl: string } | null; createdAt: string; url: string } | null> };
      } | null>;
    } | null;
  } | null;
};

export async function recentComments(client: GitHubClient): Promise<CommentItem[]> {
  const result = await client.graphql<DiscussionResult>(`
    query RecentComments($owner: String!, $repo: String!) {
      repository(owner: $owner, name: $repo) {
        discussions(first: 30, orderBy: {field: UPDATED_AT, direction: DESC}) {
          nodes {
            title
            url
            comments(last: 30) {
              nodes { id body author { login avatarUrl } createdAt url }
            }
          }
        }
      }
    }
  `, { owner: env.owner, repo: env.repo });
  const discussions = result.repository?.discussions?.nodes ?? [];
  return discussions.flatMap((discussion) => discussion?.comments.nodes.flatMap((comment) => comment ? [{
    id: comment.id,
    body: comment.body,
    author: comment.author?.login ?? "已注销用户",
    avatarUrl: comment.author?.avatarUrl ?? "",
    createdAt: comment.createdAt,
    url: comment.url,
    discussionTitle: discussion.title,
    discussionUrl: discussion.url,
  }] : []) ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 60);
}

export async function deleteComment(client: GitHubClient, id: string) {
  if (!/^[A-Za-z0-9_+=/-]{4,300}$/.test(id)) throw Object.assign(new Error("评论 ID 无效。"), { status: 400 });
  await client.graphql(`mutation DeleteComment($id: ID!) { deleteDiscussionComment(input: {id: $id}) { clientMutationId } }`, { id });
}
