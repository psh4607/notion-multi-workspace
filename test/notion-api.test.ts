import { afterEach, describe, expect, it, vi } from "vitest";

import { searchNotion } from "../src/remote/notion-api.js";

const READ_OPERATIONS = [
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

const WRITE_OPERATIONS = [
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

describe("Notion API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the current Notion API version", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await searchNotion("secret-token", "roadmap");

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("notion-version")).toBe("2026-03-11");
  });

  it("exposes a fixed allowlist of read operations", async () => {
    const api = await import("../src/remote/notion-api.js");

    expect(api.QUERY_OPERATIONS).toEqual(READ_OPERATIONS);
    expect(api.executeNotionQuery).toBeTypeOf("function");
  });

  it("exposes a fixed allowlist of write operations", async () => {
    const api = await import("../src/remote/notion-api.js");

    expect(api.MUTATION_OPERATIONS).toEqual(WRITE_OPERATIONS);
    expect(api.executeNotionMutation).toBeTypeOf("function");
  });

  it("routes a data source query without leaking the path parameter into the body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ results: [], has_more: false }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { executeNotionQuery } = await import("../src/remote/notion-api.js");

    await executeNotionQuery("secret-token", "query_data_source", {
      data_source_id: "source/id",
      page_size: 25,
      filter: { property: "Status", status: { equals: "Open" } },
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.notion.com/v1/data_sources/source%2Fid/query");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      page_size: 25,
      filter: { property: "Status", status: { equals: "Open" } },
    });
  });

  it("routes endpoint-specific query parameters separately from JSON bodies", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ results: [], has_more: false }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { executeNotionQuery } = await import("../src/remote/notion-api.js");

    await executeNotionQuery("secret-token", "query_data_source", {
      data_source_id: "source",
      filter_properties: ["Name", "Status"],
      page_size: 25,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://api.notion.com/v1/data_sources/source/query?filter_properties=Name&filter_properties=Status",
    );
    expect(JSON.parse(String(init.body))).toEqual({ page_size: 25 });
  });

  it.each([
    ["retrieve_page", { page_id: "page" }, "GET", "/pages/page"],
    ["retrieve_page_markdown", { page_id: "page" }, "GET", "/pages/page/markdown"],
    [
      "retrieve_page_property",
      { page_id: "page", property_id: "prop" },
      "GET",
      "/pages/page/properties/prop",
    ],
    ["retrieve_block", { block_id: "block" }, "GET", "/blocks/block"],
    ["list_block_children", { block_id: "block" }, "GET", "/blocks/block/children"],
    ["retrieve_database", { database_id: "db" }, "GET", "/databases/db"],
    ["retrieve_data_source", { data_source_id: "source" }, "GET", "/data_sources/source"],
    ["query_data_source", { data_source_id: "source" }, "POST", "/data_sources/source/query"],
    [
      "list_data_source_templates",
      { data_source_id: "source" },
      "GET",
      "/data_sources/source/templates",
    ],
    ["list_users", {}, "GET", "/users"],
    ["retrieve_user", { user_id: "user" }, "GET", "/users/user"],
    ["retrieve_self", {}, "GET", "/users/me"],
    ["list_comments", { block_id: "block" }, "GET", "/comments?block_id=block"],
    ["retrieve_comment", { comment_id: "comment" }, "GET", "/comments/comment"],
    ["query_meeting_notes", {}, "POST", "/blocks/meeting_notes/query"],
    ["retrieve_async_task", { task_id: "task" }, "GET", "/async_tasks/task"],
    ["list_views", {}, "GET", "/views"],
    ["retrieve_view", { view_id: "view" }, "GET", "/views/view"],
    [
      "get_view_query_results",
      { view_id: "view", query_id: "query" },
      "GET",
      "/views/view/queries/query",
    ],
    ["list_file_uploads", {}, "GET", "/file_uploads"],
    [
      "retrieve_file_upload",
      { file_upload_id: "upload" },
      "GET",
      "/file_uploads/upload",
    ],
  ] as const)(
    "routes read operation %s",
    async (operation, parameters, method, expectedPath) => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
      vi.stubGlobal("fetch", fetchMock);
      const { executeNotionQuery } = await import("../src/remote/notion-api.js");

      await executeNotionQuery("secret-token", operation, parameters);

      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(`https://api.notion.com/v1${expectedPath}`);
      expect(init.method).toBe(method);
    },
  );

  it.each([
    ["create_page", {}, "POST", "/pages"],
    ["update_page", { page_id: "page" }, "PATCH", "/pages/page"],
    ["move_page", { page_id: "page" }, "POST", "/pages/page/move"],
    ["update_page_markdown", { page_id: "page" }, "PATCH", "/pages/page/markdown"],
    [
      "append_block_children",
      { block_id: "block" },
      "PATCH",
      "/blocks/block/children",
    ],
    ["update_block", { block_id: "block" }, "PATCH", "/blocks/block"],
    ["delete_block", { block_id: "block" }, "DELETE", "/blocks/block"],
    ["create_database", {}, "POST", "/databases"],
    ["update_database", { database_id: "db" }, "PATCH", "/databases/db"],
    ["create_data_source", {}, "POST", "/data_sources"],
    [
      "update_data_source",
      { data_source_id: "source" },
      "PATCH",
      "/data_sources/source",
    ],
    ["create_comment", {}, "POST", "/comments"],
    ["update_comment", { comment_id: "comment" }, "PATCH", "/comments/comment"],
    ["delete_comment", { comment_id: "comment" }, "DELETE", "/comments/comment"],
    ["create_view", {}, "POST", "/views"],
    ["update_view", { view_id: "view" }, "PATCH", "/views/view"],
    ["delete_view", { view_id: "view" }, "DELETE", "/views/view"],
    ["create_view_query", { view_id: "view" }, "POST", "/views/view/queries"],
    [
      "delete_view_query",
      { view_id: "view", query_id: "query" },
      "DELETE",
      "/views/view/queries/query",
    ],
    ["create_file_upload", {}, "POST", "/file_uploads"],
    [
      "complete_file_upload",
      { file_upload_id: "upload" },
      "POST",
      "/file_uploads/upload/complete",
    ],
  ] as const)(
    "routes write operation %s",
    async (operation, parameters, method, expectedPath) => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
      vi.stubGlobal("fetch", fetchMock);
      const { executeNotionMutation } = await import("../src/remote/notion-api.js");

      await executeNotionMutation("secret-token", operation, parameters);

      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(`https://api.notion.com/v1${expectedPath}`);
      expect(init.method).toBe(method);
    },
  );
});
