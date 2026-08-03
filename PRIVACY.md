# Privacy Policy

Effective date: August 3, 2026

Notion Multi Workspace lets one Codex user read and, when explicitly requested, update content in multiple Notion workspaces through a fixed set of MCP tools.

## Data processed

The service processes the following information only as needed to provide the connector:

- Notion OAuth access and refresh tokens
- Notion workspace identifiers, names, and icons returned by Notion OAuth
- Notion user identifiers, names, and profile images visible to the connection; email addresses are not requested
- A service-generated pseudonymous user identifier and connection identifiers
- Search queries, object identifiers, and operation parameters sent when a user invokes a tool
- Notion content returned for that invocation and content the user explicitly asks the connector to create, update, move, archive, or delete
- Basic operational metadata normally handled by the hosting platform, such as request time, route, and error status

The service requests Notion user information without email addresses so user-related API results can include names and profile images. It does not request email-address access. It also requests only the content and comment capabilities needed for the published read and write operations.

## Storage and use

Notion OAuth tokens are encrypted with AES-256-GCM before they are stored in Cloudflare D1. Encryption keys and the Notion client secret are stored as Cloudflare Worker secrets. Workspace connection metadata is stored so the service can list and address connected workspaces.

Queries, operation parameters, returned content, and user-requested write content are processed to complete the current request and are not intentionally stored by the application. They may pass through Cloudflare infrastructure while the request is processed.

Data is used only to authenticate connections, route requests to the selected Notion workspace, return requested content, perform explicitly requested changes, prevent abuse, and maintain service reliability. It is not sold or used for advertising.

## Sharing and subprocessors

The service sends requests to Notion on the user's behalf and uses Cloudflare Workers, D1, and KV to operate the connector. Data may therefore be processed by Notion and Cloudflare under their respective terms and privacy policies. The service does not otherwise share data except when required by law or necessary to protect the service and its users.

## Retention and deletion

Connection records and encrypted tokens are retained while a connection remains active or while needed to operate and secure the service. A user may revoke the connection from Notion. For deletion or privacy requests, contact the developer at [psh30095@gmail.com](mailto:psh30095@gmail.com). Identity or connection ownership may need to be verified before deletion.

## Security

Additional-workspace authorization links are single-use and expire after 10 minutes. The connector uses OAuth 2.1 with PKCE for MCP authentication, HTTPS in transit, least-privilege Notion capabilities for the published operations, explicit connection selection for writes, and encrypted token storage. No system can guarantee absolute security.

## Changes

Material changes to this policy will be published in this repository with a revised effective date.
