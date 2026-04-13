# Email on Acid MCP Server

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) server that wraps the [Email on Acid API v5](https://api.emailonacid.com/docs/latest/overview), giving AI assistants the ability to create email rendering tests, retrieve screenshots across 100+ email clients, run spam checks, and manage test results.

> **Note:** Email on Acid is being succeeded by [Mailgun Inspect](https://github.com/sam-david/mailgun-mcp). Existing EoA customers will begin migrating in June 2026. If you're starting fresh, consider using the Mailgun Inspect MCP instead.

## Setup

### Prerequisites

- Node.js 18+
- An Email on Acid account with API access
- Your **API key** (provided by Email on Acid) and **account password** (set in their web portal)

### Install and build

```bash
git clone https://github.com/sam-david/email-on-acid-mcp.git
cd email-on-acid-mcp
npm install
npm run build
```

### Configure in Claude Code

Add to `~/.claude.json`:

```json
{
  "mcpServers": {
    "email-on-acid": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/email-on-acid-mcp/dist/index.js"],
      "env": {
        "EOA_API_KEY": "your-api-key",
        "EOA_PASSWORD": "your-account-password"
      }
    }
  }
}
```

### Sandbox mode

For testing without real credentials, set both `EOA_API_KEY` and `EOA_PASSWORD` to `sandbox`. This uses Email on Acid's built-in sandbox environment which returns mock responses.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `EOA_API_KEY` | Yes | Your Email on Acid API key |
| `EOA_PASSWORD` | Yes | Your Email on Acid account password |

## Tools (26)

### Authentication

| Tool | Description |
|------|-------------|
| `validate_auth` | Validate your API credentials. Returns `{"success": true}` if configured correctly. |

### Email Clients

| Tool | Description |
|------|-------------|
| `get_email_clients` | Get all available email clients for testing, organized by category (Web, Application, Mobile). Each client includes its ID, name, OS, and whether it supports image blocking or rotation. |
| `get_default_clients` | Get the list of client IDs currently configured as defaults for new tests. |
| `set_default_clients` | Update the default client list. Pass an array of client IDs. Invalid IDs generate warnings but don't block the update. Passing an empty array clears defaults and processes ALL clients. |

### Email Testing

| Tool | Description |
|------|-------------|
| `create_email_test` | Create a new email rendering test. Requires a `subject` and either `html` content or a `url` to fetch from. Optionally specify which `clients` to test, enable `image_blocking`, set `transfer_encoding`/`charset`, or use `sandbox` mode. Returns a test ID for polling results. |
| `create_email_test_with_spam` | Same as `create_email_test` but also runs spam filter checks. Configure the spam test via `spam_test_method` (`eoa`, `smtp`, or `seed`), `spam_from_address`, SMTP credentials, or a seed list key. |
| `list_email_tests` | List all email tests. Results are retained for 90 days. |
| `search_email_tests` | Search email tests by date range (`from`/`to`), `subject` (exact, case-insensitive), with pagination (`results`, `page`). |
| `get_email_test` | Get info for a specific test including its subject, submission date, and per-client processing status (`completed`, `processing`, `bounced` arrays). Automatically requeues screenshots stuck processing for more than 3 minutes. |
| `delete_email_test` | Permanently delete a test. Cannot be recovered. |
| `get_email_test_results` | Get screenshot results for a test. Returns screenshot URLs (`default`, `no_images`, `horizontal`, `horizontal_no_images`), thumbnails, processing status, send/completion timestamps, and bounce details per client. Optionally pass a `client_id` to get a single client's results. |
| `reprocess_screenshots` | Request a free retake of screenshots for specific clients. Useful when screenshots look incorrect. Replaces images at existing URLs. |
| `get_email_test_content` | Get the original HTML content that was submitted for a test. |
| `get_email_test_content_inlined` | Get the HTML content with all CSS stylesheets inlined. |
| `get_email_test_content_text` | Get a plain-text approximation of the email content. |
| `get_email_spam_results` | Get spam filter results for an email test that had spam testing enabled. Returns per-filter results with `spam` status (1=spam, -1=not spam, 0=neutral), client type (b2c/b2b), and details. |
| `get_email_spam_seed_list` | Get the seed list email addresses for a test that used the seed spam test method. |

### Spam Testing (Standalone)

| Tool | Description |
|------|-------------|
| `get_spam_clients` | Get the list of available spam filter clients with their type (b2c/b2b) and description. |
| `create_spam_test` | Create a standalone spam test. Requires `subject` and either `html` or `url`. Configure delivery via `test_method` (`eoa`, `smtp`, `seed`), SMTP credentials, or a reserved seed list key. |
| `list_spam_tests` | List all spam tests (retained for 90 days). |
| `search_spam_tests` | Search spam tests by date range, subject, with pagination. |
| `get_spam_test_results` | Get results for a standalone spam test. Same response format as `get_email_spam_results`. |
| `delete_spam_test` | Permanently delete a spam test. |
| `get_spam_test_seed_list` | Get seed list addresses for a seed-method spam test. |
| `reserve_spam_seed_list` | Pre-reserve seed list addresses before creating a test. Returns a `key` (pass to `create_spam_test`) and an `address_list` to send your test email to. |

### Unified Search

| Tool | Description |
|------|-------------|
| `search_all_tests` | Search across both email and spam tests with the most filter options: date range, `subject`, `type` (`email-test`/`spam-test`), pagination, and enterprise fields (`customer_id`, `reference_id`). |

## Typical Workflow

1. **Create a test** with `create_email_test` (pass your HTML + subject)
2. **Poll status** with `get_email_test` until clients move from `processing` to `completed`
3. **Retrieve screenshots** with `get_email_test_results` to see how the email renders across clients
4. **Reprocess** any odd-looking screenshots with `reprocess_screenshots`
5. **Clean up** with `delete_email_test` when done

## API Reference

- [Email on Acid API v5 Documentation](https://api.emailonacid.com/docs/latest/overview)

## License

ISC
