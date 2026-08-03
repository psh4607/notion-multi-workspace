const NOTION_VERSION = "2026-03-11";

export const QUERY_OPERATIONS = [
  "retrieve_page",
  "retrieve_page_markdown",
  "retrieve_page_property",
  "retrieve_block",
  "list_block_children",
  "retrieve_database",
  "retrieve_data_source",
  "query_data_source",
  "list_data_source_templates",
  "list_users",
  "retrieve_user",
  "retrieve_self",
  "list_comments",
  "retrieve_comment",
  "query_meeting_notes",
  "retrieve_async_task",
  "list_views",
  "retrieve_view",
  "get_view_query_results",
  "list_file_uploads",
  "retrieve_file_upload",
] as const;

export const MUTATION_OPERATIONS = [
  "create_page",
  "update_page",
  "move_page",
  "update_page_markdown",
  "append_block_children",
  "update_block",
  "delete_block",
  "create_database",
  "update_database",
  "create_data_source",
  "update_data_source",
  "create_comment",
  "update_comment",
  "delete_comment",
  "create_view",
  "update_view",
  "delete_view",
  "create_view_query",
  "delete_view_query",
  "create_file_upload",
  "complete_file_upload",
] as const;

export type NotionQueryOperation = (typeof QUERY_OPERATIONS)[number];
export type NotionMutationOperation = (typeof MUTATION_OPERATIONS)[number];
export type NotionParameters = Record<string, unknown>;

type OperationSpec = {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  pathKeys: readonly string[];
  queryKeys?: readonly string[];
  path: (parameters: NotionParameters) => string;
};

function idPath(prefix: string, key: string, suffix = ""): OperationSpec["path"] {
  return (parameters) =>
    `${prefix}/${encodeURIComponent(requiredString(parameters, key))}${suffix}`;
}

const QUERY_SPECS: Record<NotionQueryOperation, OperationSpec> = {
  retrieve_page: {
    method: "GET",
    pathKeys: ["page_id"],
    path: idPath("/pages", "page_id"),
  },
  retrieve_page_markdown: {
    method: "GET",
    pathKeys: ["page_id"],
    path: idPath("/pages", "page_id", "/markdown"),
  },
  retrieve_page_property: {
    method: "GET",
    pathKeys: ["page_id", "property_id"],
    path: (parameters) =>
      `/pages/${encodeURIComponent(requiredString(parameters, "page_id"))}/properties/${encodeURIComponent(requiredString(parameters, "property_id"))}`,
  },
  retrieve_block: {
    method: "GET",
    pathKeys: ["block_id"],
    path: idPath("/blocks", "block_id"),
  },
  list_block_children: {
    method: "GET",
    pathKeys: ["block_id"],
    path: idPath("/blocks", "block_id", "/children"),
  },
  retrieve_database: {
    method: "GET",
    pathKeys: ["database_id"],
    path: idPath("/databases", "database_id"),
  },
  retrieve_data_source: {
    method: "GET",
    pathKeys: ["data_source_id"],
    path: idPath("/data_sources", "data_source_id"),
  },
  query_data_source: {
    method: "POST",
    pathKeys: ["data_source_id"],
    queryKeys: ["filter_properties"],
    path: idPath("/data_sources", "data_source_id", "/query"),
  },
  list_data_source_templates: {
    method: "GET",
    pathKeys: ["data_source_id"],
    path: idPath("/data_sources", "data_source_id", "/templates"),
  },
  list_users: { method: "GET", pathKeys: [], path: () => "/users" },
  retrieve_user: {
    method: "GET",
    pathKeys: ["user_id"],
    path: idPath("/users", "user_id"),
  },
  retrieve_self: { method: "GET", pathKeys: [], path: () => "/users/me" },
  list_comments: { method: "GET", pathKeys: [], path: () => "/comments" },
  retrieve_comment: {
    method: "GET",
    pathKeys: ["comment_id"],
    path: idPath("/comments", "comment_id"),
  },
  query_meeting_notes: {
    method: "POST",
    pathKeys: [],
    path: () => "/blocks/meeting_notes/query",
  },
  retrieve_async_task: {
    method: "GET",
    pathKeys: ["task_id"],
    path: idPath("/async_tasks", "task_id"),
  },
  list_views: { method: "GET", pathKeys: [], path: () => "/views" },
  retrieve_view: {
    method: "GET",
    pathKeys: ["view_id"],
    path: idPath("/views", "view_id"),
  },
  get_view_query_results: {
    method: "GET",
    pathKeys: ["view_id", "query_id"],
    path: (parameters) =>
      `/views/${encodeURIComponent(requiredString(parameters, "view_id"))}/queries/${encodeURIComponent(requiredString(parameters, "query_id"))}`,
  },
  list_file_uploads: {
    method: "GET",
    pathKeys: [],
    path: () => "/file_uploads",
  },
  retrieve_file_upload: {
    method: "GET",
    pathKeys: ["file_upload_id"],
    path: idPath("/file_uploads", "file_upload_id"),
  },
};

const MUTATION_SPECS: Record<NotionMutationOperation, OperationSpec> = {
  create_page: { method: "POST", pathKeys: [], path: () => "/pages" },
  update_page: {
    method: "PATCH",
    pathKeys: ["page_id"],
    path: idPath("/pages", "page_id"),
  },
  move_page: {
    method: "POST",
    pathKeys: ["page_id"],
    path: idPath("/pages", "page_id", "/move"),
  },
  update_page_markdown: {
    method: "PATCH",
    pathKeys: ["page_id"],
    path: idPath("/pages", "page_id", "/markdown"),
  },
  append_block_children: {
    method: "PATCH",
    pathKeys: ["block_id"],
    path: idPath("/blocks", "block_id", "/children"),
  },
  update_block: {
    method: "PATCH",
    pathKeys: ["block_id"],
    path: idPath("/blocks", "block_id"),
  },
  delete_block: {
    method: "DELETE",
    pathKeys: ["block_id"],
    path: idPath("/blocks", "block_id"),
  },
  create_database: {
    method: "POST",
    pathKeys: [],
    path: () => "/databases",
  },
  update_database: {
    method: "PATCH",
    pathKeys: ["database_id"],
    path: idPath("/databases", "database_id"),
  },
  create_data_source: {
    method: "POST",
    pathKeys: [],
    path: () => "/data_sources",
  },
  update_data_source: {
    method: "PATCH",
    pathKeys: ["data_source_id"],
    path: idPath("/data_sources", "data_source_id"),
  },
  create_comment: { method: "POST", pathKeys: [], path: () => "/comments" },
  update_comment: {
    method: "PATCH",
    pathKeys: ["comment_id"],
    path: idPath("/comments", "comment_id"),
  },
  delete_comment: {
    method: "DELETE",
    pathKeys: ["comment_id"],
    path: idPath("/comments", "comment_id"),
  },
  create_view: { method: "POST", pathKeys: [], path: () => "/views" },
  update_view: {
    method: "PATCH",
    pathKeys: ["view_id"],
    path: idPath("/views", "view_id"),
  },
  delete_view: {
    method: "DELETE",
    pathKeys: ["view_id"],
    path: idPath("/views", "view_id"),
  },
  create_view_query: {
    method: "POST",
    pathKeys: ["view_id"],
    path: idPath("/views", "view_id", "/queries"),
  },
  delete_view_query: {
    method: "DELETE",
    pathKeys: ["view_id", "query_id"],
    path: (parameters) =>
      `/views/${encodeURIComponent(requiredString(parameters, "view_id"))}/queries/${encodeURIComponent(requiredString(parameters, "query_id"))}`,
  },
  create_file_upload: {
    method: "POST",
    pathKeys: [],
    path: () => "/file_uploads",
  },
  complete_file_upload: {
    method: "POST",
    pathKeys: ["file_upload_id"],
    path: idPath("/file_uploads", "file_upload_id", "/complete"),
  },
};

export async function executeNotionQuery(
  accessToken: string,
  operation: NotionQueryOperation,
  parameters: NotionParameters,
): Promise<unknown> {
  const spec = QUERY_SPECS[operation];
  const queryKeys = spec.queryKeys ?? [];
  const payload = withoutKeys(parameters, [...spec.pathKeys, ...queryKeys]);
  const query =
    spec.method === "GET"
      ? withoutKeys(parameters, spec.pathKeys)
      : pickKeys(parameters, queryKeys);
  const path = withQuery(spec.path(parameters), query);
  return notionRequest(accessToken, path, {
    method: spec.method,
    body: spec.method === "GET" ? undefined : JSON.stringify(payload),
  });
}

export async function executeNotionMutation(
  accessToken: string,
  operation: NotionMutationOperation,
  parameters: NotionParameters,
): Promise<unknown> {
  const spec = MUTATION_SPECS[operation];
  const payload = withoutKeys(parameters, spec.pathKeys);
  return notionRequest(accessToken, spec.path(parameters), {
    method: spec.method,
    body: spec.method === "DELETE" ? undefined : JSON.stringify(payload),
  });
}

function requiredString(parameters: NotionParameters, key: string): string {
  const value = parameters[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Notion parameter must be a non-empty string: ${key}`);
  }
  return value;
}

function withoutKeys(
  parameters: NotionParameters,
  keys: readonly string[],
): NotionParameters {
  return Object.fromEntries(
    Object.entries(parameters).filter(([key]) => !keys.includes(key)),
  );
}

function pickKeys(
  parameters: NotionParameters,
  keys: readonly string[],
): NotionParameters {
  return Object.fromEntries(
    Object.entries(parameters).filter(([key]) => keys.includes(key)),
  );
}

function withQuery(path: string, parameters: NotionParameters): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(parameters)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "object") {
          throw new Error(`Notion query parameter must be scalar: ${key}`);
        }
        query.append(key, String(item));
      }
      continue;
    }
    if (typeof value === "object") {
      throw new Error(`Notion query parameter must be scalar: ${key}`);
    }
    query.set(key, String(value));
  }
  const suffix = query.toString();
  return suffix ? `${path}?${suffix}` : path;
}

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
