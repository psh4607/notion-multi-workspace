const NOTION_VERSION = "2022-06-28";

export type NotionSearchResponse = { results?: unknown[] } & Record<
  string,
  unknown
>;

async function notionRequest<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`https://api.notion.com/v1${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
      "notion-version": NOTION_VERSION,
      ...init.headers,
    },
  });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Notion API ${response.status}: ${message.slice(0, 500)}`);
  }
  return response.json<T>();
}

export function searchNotion(accessToken: string, query: string) {
  return notionRequest<NotionSearchResponse>(accessToken, "/search", {
    method: "POST",
    body: JSON.stringify({
      query,
      page_size: 100,
      sort: { direction: "descending", timestamp: "last_edited_time" },
    }),
  });
}

export async function fetchNotionPage(accessToken: string, pageId: string) {
  const encodedPageId = encodeURIComponent(pageId);
  const [page, children] = await Promise.all([
    notionRequest<Record<string, unknown>>(accessToken, `/pages/${encodedPageId}`),
    notionRequest<Record<string, unknown>>(
      accessToken,
      `/blocks/${encodedPageId}/children?page_size=100`,
    ),
  ]);
  return { page, children };
}
