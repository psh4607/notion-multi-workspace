# Operation parameters

Pass Notion REST API fields in `parameters`. The identifiers below are removed from the payload and inserted into the request path. Other values remain native Notion JSON. Cursor-based reads accept `start_cursor` and `page_size` where the endpoint supports them.

## `notion_query`

| Operation | Required path identifiers |
| --- | --- |
| `retrieve_page` | `page_id` |
| `retrieve_page_markdown` | `page_id` |
| `retrieve_page_property` | `page_id`, `property_id` |
| `retrieve_block` | `block_id` |
| `list_block_children` | `block_id` |
| `retrieve_database` | `database_id` |
| `retrieve_data_source` | `data_source_id` |
| `query_data_source` | `data_source_id` |
| `list_data_source_templates` | `data_source_id` |
| `list_users` | none |
| `retrieve_user` | `user_id` |
| `retrieve_self` | none |
| `list_comments` | none; normally pass query field `block_id` |
| `retrieve_comment` | `comment_id` |
| `query_meeting_notes` | none |
| `retrieve_async_task` | `task_id` |
| `list_views` | none; pass query field `database_id` or `data_source_id` |
| `retrieve_view` | `view_id` |
| `get_view_query_results` | `view_id`, `query_id` |
| `list_file_uploads` | none |
| `retrieve_file_upload` | `file_upload_id` |

## `notion_mutate`

| Operation | Required path identifiers |
| --- | --- |
| `create_page` | none |
| `update_page` | `page_id` |
| `move_page` | `page_id` |
| `update_page_markdown` | `page_id` |
| `append_block_children` | `block_id` |
| `update_block` | `block_id` |
| `delete_block` | `block_id` |
| `create_database` | none |
| `update_database` | `database_id` |
| `create_data_source` | none |
| `update_data_source` | `data_source_id` |
| `create_comment` | none |
| `update_comment` | `comment_id` |
| `delete_comment` | `comment_id` |
| `create_view` | none |
| `update_view` | `view_id` |
| `delete_view` | `view_id` |
| `create_view_query` | `view_id` |
| `delete_view_query` | `view_id`, `query_id` |
| `create_file_upload` | none |
| `complete_file_upload` | `file_upload_id` |

Never place OAuth tokens in parameters. Binary file bytes and the multipart `/send` step are not supported by the generic JSON mutation tool. External-URL imports and create/list/retrieve/complete file-upload records are supported.
