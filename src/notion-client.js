import { Client } from "@notionhq/client";

export function createNotionClient({ auth }) {
  const client = new Client({ auth });

  return {
    search: ({ query }) =>
      client.search({
        query,
        page_size: 100,
        sort: { direction: "descending", timestamp: "last_edited_time" },
      }),
    fetch: async ({ pageId }) => {
      const [page, children] = await Promise.all([
        client.pages.retrieve({ page_id: pageId }),
        client.blocks.children.list({ block_id: pageId, page_size: 100 }),
      ]);

      return {
        page,
        blocks: children.results,
        hasMoreBlocks: children.has_more,
        nextBlockCursor: children.next_cursor,
      };
    },
  };
}
