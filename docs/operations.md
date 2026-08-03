# Notion operation reference

The plugin keeps a fixed six-tool MCP surface. `notion_query` and `notion_mutate` route an allowlisted operation to one explicit `connectionId`; they do not accept a Notion token.

All `parameters` names follow the Notion REST API. Path identifiers listed below are required. Pagination parameters such as `start_cursor` and `page_size`, filters, sorts, properties, and request bodies use Notion's native JSON shapes.

See Notion's [API reference](https://developers.notion.com/reference/intro) for endpoint request bodies and [connection capabilities](https://developers.notion.com/reference/capabilities) for the permissions each operation requires.

## Read operations

| Operation | Required path parameters | Purpose |
| --- | --- | --- |
| `retrieve_page` | `page_id` | Retrieve page metadata and properties |
| `retrieve_page_markdown` | `page_id` | Retrieve page content as Markdown; supports `include_transcript` |
| `retrieve_page_property` | `page_id`, `property_id` | Retrieve a page property item |
| `retrieve_block` | `block_id` | Retrieve one block |
| `list_block_children` | `block_id` | List child blocks with cursor pagination |
| `retrieve_database` | `database_id` | Retrieve a database container |
| `retrieve_data_source` | `data_source_id` | Retrieve a data source and its schema |
| `query_data_source` | `data_source_id` | Query rows using Notion filters and sorts |
| `list_data_source_templates` | `data_source_id` | List templates in a data source |
| `list_users` | none | List users visible to the integration |
| `retrieve_user` | `user_id` | Retrieve a visible user |
| `retrieve_self` | none | Retrieve the integration bot user |
| `list_comments` | none; normally pass `block_id` | List comments with cursor pagination |
| `retrieve_comment` | `comment_id` | Retrieve one comment |
| `query_meeting_notes` | none | Query meeting-note blocks |
| `retrieve_async_task` | `task_id` | Poll an asynchronous Notion task |
| `list_views` | none; pass `database_id` or `data_source_id` | List database/data-source views |
| `retrieve_view` | `view_id` | Retrieve a view |
| `get_view_query_results` | `view_id`, `query_id` | Retrieve view-query results |
| `list_file_uploads` | none | List file-upload records |
| `retrieve_file_upload` | `file_upload_id` | Retrieve one file-upload record |

Example:

```json
{
  "connectionId": "connection-a",
  "operation": "query_data_source",
  "parameters": {
    "data_source_id": "...",
    "filter": { "property": "Status", "status": { "equals": "Open" } },
    "page_size": 25
  }
}
```

## Write operations

| Operation | Required path parameters | Purpose |
| --- | --- | --- |
| `create_page` | none | Create a page under the supplied `parent` |
| `update_page` | `page_id` | Update page properties, icon, cover, lock, or archive state |
| `move_page` | `page_id` | Move a page to the supplied `parent` |
| `update_page_markdown` | `page_id` | Insert, replace, or update Markdown content |
| `append_block_children` | `block_id` | Append or position child blocks |
| `update_block` | `block_id` | Update a block |
| `delete_block` | `block_id` | Move a block to trash |
| `create_database` | none | Create a database and initial data source |
| `update_database` | `database_id` | Update a database container |
| `create_data_source` | none | Create a data source under the supplied parent |
| `update_data_source` | `data_source_id` | Update a data-source schema or metadata |
| `create_comment` | none | Create a comment or discussion reply |
| `update_comment` | `comment_id` | Update comment text or Markdown |
| `delete_comment` | `comment_id` | Delete a comment |
| `create_view` | none | Create a view using the Notion request body |
| `update_view` | `view_id` | Update a view using the Notion request body |
| `delete_view` | `view_id` | Delete a view |
| `create_view_query` | `view_id` | Create a saved query for a view |
| `delete_view_query` | `view_id`, `query_id` | Delete a saved view query |
| `create_file_upload` | none | Create a single-part, multipart, or external-URL upload record |
| `complete_file_upload` | `file_upload_id` | Complete a multipart upload |

Example:

```json
{
  "connectionId": "connection-a",
  "operation": "create_page",
  "parameters": {
    "parent": { "page_id": "..." },
    "properties": {
      "title": { "title": [{ "text": { "content": "Release notes" } }] }
    },
    "markdown": "# Release notes\n\nCreated through the selected workspace connection."
  }
}
```

## File-upload boundary

The generic JSON tool does not accept binary file bytes and does not implement Notion's multipart `/send` request. This avoids transporting arbitrary binary payloads through MCP JSON or making the Worker fetch user-supplied URLs. External-URL imports and the create/list/retrieve/complete lifecycle remain available through the allowlist.
