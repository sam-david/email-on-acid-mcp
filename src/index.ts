#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { EmailOnAcidClient } from "./client.js";

const apiKey = process.env.EOA_API_KEY ?? "";
const password = process.env.EOA_PASSWORD ?? "";

if (!apiKey || !password) {
  console.error(
    "Missing EOA_API_KEY and/or EOA_PASSWORD environment variables."
  );
  process.exit(1);
}

const eoa = new EmailOnAcidClient(apiKey, password);

function ok(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function err(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

const server = new McpServer({
  name: "email-on-acid",
  version: "1.0.0",
});

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

server.tool("validate_auth", "Validate your Email on Acid API credentials", async () => {
  try {
    return ok(await eoa.get("/auth"));
  } catch (e) {
    return err(e);
  }
});

// ---------------------------------------------------------------------------
// Email Clients
// ---------------------------------------------------------------------------

server.tool(
  "get_email_clients",
  "Get all available email clients for testing",
  async () => {
    try {
      return ok(await eoa.get("/email/clients"));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_default_clients",
  "Get the currently configured default email client list",
  async () => {
    try {
      return ok(await eoa.get("/email/clients/default"));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "set_default_clients",
  "Set the default email clients used for new tests",
  { clients: z.array(z.string()).describe("Array of client IDs to set as defaults") },
  async ({ clients }) => {
    try {
      return ok(await eoa.put("/email/clients/default", { clients }));
    } catch (e) {
      return err(e);
    }
  }
);

// ---------------------------------------------------------------------------
// Email Testing
// ---------------------------------------------------------------------------

server.tool(
  "create_email_test",
  "Create a new email rendering test. Provide either html or url as the email source.",
  {
    subject: z.string().describe("Email subject line"),
    html: z.string().optional().describe("HTML content of the email (required if no url)"),
    url: z.string().optional().describe("URL to fetch email HTML from (required if no html)"),
    transfer_encoding: z
      .enum(["base64", "quoted-printable", "7bit", "8bit"])
      .optional()
      .describe("Transfer encoding (default: 8bit)"),
    charset: z.string().optional().describe("Character set (default: utf-8)"),
    free_test: z.boolean().optional().describe("Run as a free test with limited features"),
    sandbox: z.boolean().optional().describe("Sandbox mode — test without creating real content"),
    reference_id: z.string().optional().describe("Enterprise: internal reference ID"),
    customer_id: z.string().optional().describe("Enterprise: customer ID (required for resellers)"),
    clients: z
      .array(z.string())
      .optional()
      .describe("Client IDs to test against (omit to use defaults)"),
    image_blocking: z
      .boolean()
      .optional()
      .describe("Also capture screenshots with images blocked"),
  },
  async (args) => {
    try {
      const body: Record<string, unknown> = { subject: args.subject };
      if (args.html !== undefined) body.html = args.html;
      if (args.url !== undefined) body.url = args.url;
      if (args.transfer_encoding !== undefined) body.transfer_encoding = args.transfer_encoding;
      if (args.charset !== undefined) body.charset = args.charset;
      if (args.free_test !== undefined) body.free_test = args.free_test;
      if (args.sandbox !== undefined) body.sandbox = args.sandbox;
      if (args.reference_id !== undefined) body.reference_id = args.reference_id;
      if (args.customer_id !== undefined) body.customer_id = args.customer_id;
      if (args.clients !== undefined) body.clients = args.clients;
      if (args.image_blocking !== undefined) body.image_blocking = args.image_blocking;
      return ok(await eoa.post("/email/tests", body));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "create_email_test_with_spam",
  "Create an email rendering test that also runs spam filter checks",
  {
    subject: z.string().describe("Email subject line"),
    html: z.string().optional().describe("HTML content of the email (required if no url)"),
    url: z.string().optional().describe("URL to fetch email HTML from (required if no html)"),
    transfer_encoding: z
      .enum(["base64", "quoted-printable", "7bit", "8bit"])
      .optional()
      .describe("Transfer encoding (default: 8bit)"),
    charset: z.string().optional().describe("Character set (default: utf-8)"),
    clients: z
      .array(z.string())
      .optional()
      .describe("Client IDs to test against (omit to use defaults)"),
    image_blocking: z
      .boolean()
      .optional()
      .describe("Also capture screenshots with images blocked"),
    spam_test_method: z
      .enum(["eoa", "smtp", "seed"])
      .optional()
      .describe("How to send the spam test (default: eoa)"),
    spam_from_address: z
      .string()
      .optional()
      .describe("From address for the spam test"),
    spam_seed_key: z
      .string()
      .optional()
      .describe("Seed list key from reserve_spam_seed_list (for seed method)"),
    smtp_host: z.string().optional().describe("SMTP host (required for smtp method)"),
    smtp_port: z.number().optional().describe("SMTP port (default: 25)"),
    smtp_secure: z.enum(["ssl", "tls", ""]).optional().describe("SMTP security mode"),
    smtp_username: z.string().optional().describe("SMTP username"),
    smtp_password: z.string().optional().describe("SMTP password"),
  },
  async (args) => {
    try {
      const body: Record<string, unknown> = { subject: args.subject };
      if (args.html !== undefined) body.html = args.html;
      if (args.url !== undefined) body.url = args.url;
      if (args.transfer_encoding !== undefined) body.transfer_encoding = args.transfer_encoding;
      if (args.charset !== undefined) body.charset = args.charset;
      if (args.clients !== undefined) body.clients = args.clients;
      if (args.image_blocking !== undefined) body.image_blocking = args.image_blocking;

      const spam: Record<string, unknown> = {};
      if (args.spam_test_method !== undefined) spam.test_method = args.spam_test_method;
      if (args.spam_from_address !== undefined) spam.from_address = args.spam_from_address;
      if (args.spam_seed_key !== undefined) spam.key = args.spam_seed_key;
      if (args.smtp_host !== undefined) {
        const smtp_info: Record<string, unknown> = { host: args.smtp_host };
        if (args.smtp_port !== undefined) smtp_info.port = args.smtp_port;
        if (args.smtp_secure !== undefined) smtp_info.secure = args.smtp_secure;
        if (args.smtp_username !== undefined) smtp_info.username = args.smtp_username;
        if (args.smtp_password !== undefined) smtp_info.password = args.smtp_password;
        spam.smtp_info = smtp_info;
      }
      body.spam = spam;

      return ok(await eoa.post("/email/tests", body));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "list_email_tests",
  "List all email tests (retained for 90 days)",
  async () => {
    try {
      return ok(await eoa.get("/email/tests"));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "search_email_tests",
  "Search email tests by date range, subject, headers, or pagination",
  {
    from: z.string().optional().describe("Start date (YYYY-MM-DD HH:MM:SS, unix timestamp, or 'yesterday')"),
    to: z.string().optional().describe("End date (YYYY-MM-DD HH:MM:SS, unix timestamp, or 'yesterday')"),
    subject: z.string().optional().describe("Exact subject match (case-insensitive)"),
    results: z.number().optional().describe("Results per page (1-200, default: 50)"),
    page: z.number().optional().describe("Page number"),
  },
  async (args) => {
    try {
      const params = new URLSearchParams();
      if (args.from) params.set("from", args.from);
      if (args.to) params.set("to", args.to);
      if (args.subject) params.set("subject", args.subject);
      if (args.results) params.set("results", String(args.results));
      if (args.page) params.set("page", String(args.page));
      const qs = params.toString();
      return ok(await eoa.get(`/email/tests${qs ? `?${qs}` : ""}`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_email_test",
  "Get info for a specific email test including processing status of each client",
  { test_id: z.string().describe("The test ID") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.get(`/email/tests/${test_id}`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "delete_email_test",
  "Permanently delete an email test",
  { test_id: z.string().describe("The test ID to delete") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.delete(`/email/tests/${test_id}`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_email_test_results",
  "Get screenshot results for an email test. Returns screenshot URLs, thumbnails, and processing status for each client. Optionally filter to a single client.",
  {
    test_id: z.string().describe("The test ID"),
    client_id: z.string().optional().describe("Optional client ID to get results for a single client"),
  },
  async ({ test_id, client_id }) => {
    try {
      const path = client_id
        ? `/email/tests/${test_id}/results/${client_id}`
        : `/email/tests/${test_id}/results`;
      return ok(await eoa.get(path));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "reprocess_screenshots",
  "Request a free retake of screenshots for specific clients on an existing test",
  {
    test_id: z.string().describe("The test ID"),
    clients: z.array(z.string()).describe("Client IDs to reprocess"),
  },
  async ({ test_id, clients }) => {
    try {
      return ok(
        await eoa.put(`/email/tests/${test_id}/results/reprocess`, { clients })
      );
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_email_test_content",
  "Get the original HTML content submitted for a test",
  { test_id: z.string().describe("The test ID") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.get(`/email/tests/${test_id}/content`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_email_test_content_inlined",
  "Get the HTML content of a test with all CSS inlined",
  { test_id: z.string().describe("The test ID") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.get(`/email/tests/${test_id}/content/inlinecss`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_email_test_content_text",
  "Get a plain-text approximation of the email test content",
  { test_id: z.string().describe("The test ID") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.get(`/email/tests/${test_id}/content/textonly`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_email_spam_results",
  "Get spam filter results for an email test (requires spam testing enabled at creation)",
  { test_id: z.string().describe("The test ID") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.get(`/email/tests/${test_id}/spam/results`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_email_spam_seed_list",
  "Get the seed list email addresses for a seed-method spam test",
  { test_id: z.string().describe("The test ID") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.get(`/email/tests/${test_id}/spam/seedlist`));
    } catch (e) {
      return err(e);
    }
  }
);

// ---------------------------------------------------------------------------
// Spam Testing (standalone)
// ---------------------------------------------------------------------------

server.tool(
  "get_spam_clients",
  "Get the list of available spam filter clients",
  async () => {
    try {
      return ok(await eoa.get("/spam/clients"));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "create_spam_test",
  "Create a standalone spam filter test. Provide either html or url.",
  {
    subject: z.string().describe("Email subject line"),
    html: z.string().optional().describe("HTML content (required if no url)"),
    url: z.string().optional().describe("URL to fetch HTML from (required if no html)"),
    transfer_encoding: z
      .enum(["base64", "quoted-printable", "7bit", "8bit"])
      .optional()
      .describe("Transfer encoding (default: 8bit)"),
    charset: z.string().optional().describe("Character set (default: utf-8)"),
    sandbox: z.boolean().optional().describe("Sandbox mode"),
    reference_id: z.string().optional().describe("Enterprise: internal reference ID"),
    customer_id: z.string().optional().describe("Enterprise: customer ID"),
    test_method: z
      .enum(["eoa", "smtp", "seed"])
      .optional()
      .describe("How to send the spam test (default: eoa)"),
    from_address: z.string().optional().describe("Sender email address"),
    key: z.string().optional().describe("Seed list key from reserve_spam_seed_list"),
    smtp_host: z.string().optional().describe("SMTP host (required for smtp method)"),
    smtp_port: z.number().optional().describe("SMTP port (default: 25)"),
    smtp_secure: z.enum(["ssl", "tls", ""]).optional().describe("SMTP security"),
    smtp_username: z.string().optional().describe("SMTP username"),
    smtp_password: z.string().optional().describe("SMTP password"),
  },
  async (args) => {
    try {
      const body: Record<string, unknown> = { subject: args.subject };
      if (args.html !== undefined) body.html = args.html;
      if (args.url !== undefined) body.url = args.url;
      if (args.transfer_encoding !== undefined) body.transfer_encoding = args.transfer_encoding;
      if (args.charset !== undefined) body.charset = args.charset;
      if (args.sandbox !== undefined) body.sandbox = args.sandbox;
      if (args.reference_id !== undefined) body.reference_id = args.reference_id;
      if (args.customer_id !== undefined) body.customer_id = args.customer_id;
      if (args.test_method !== undefined) body.test_method = args.test_method;
      if (args.from_address !== undefined) body.from_address = args.from_address;
      if (args.key !== undefined) body.key = args.key;
      if (args.smtp_host !== undefined) {
        const smtp_info: Record<string, unknown> = { host: args.smtp_host };
        if (args.smtp_port !== undefined) smtp_info.port = args.smtp_port;
        if (args.smtp_secure !== undefined) smtp_info.secure = args.smtp_secure;
        if (args.smtp_username !== undefined) smtp_info.username = args.smtp_username;
        if (args.smtp_password !== undefined) smtp_info.password = args.smtp_password;
        body.smtp_info = smtp_info;
      }
      return ok(await eoa.post("/spam/tests", body));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "list_spam_tests",
  "List all spam tests (retained for 90 days)",
  async () => {
    try {
      return ok(await eoa.get("/spam/tests"));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "search_spam_tests",
  "Search spam tests by date range, subject, or pagination",
  {
    from: z.string().optional().describe("Start date (YYYY-MM-DD HH:MM:SS, unix timestamp, or 'yesterday')"),
    to: z.string().optional().describe("End date (YYYY-MM-DD HH:MM:SS, unix timestamp, or 'yesterday')"),
    subject: z.string().optional().describe("Exact subject match (case-insensitive)"),
    results: z.number().optional().describe("Results per page (1-200, default: 50)"),
    page: z.number().optional().describe("Page number"),
  },
  async (args) => {
    try {
      const params = new URLSearchParams();
      if (args.from) params.set("from", args.from);
      if (args.to) params.set("to", args.to);
      if (args.subject) params.set("subject", args.subject);
      if (args.results) params.set("results", String(args.results));
      if (args.page) params.set("page", String(args.page));
      const qs = params.toString();
      return ok(await eoa.get(`/spam/tests${qs ? `?${qs}` : ""}`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_spam_test_results",
  "Get spam filter results for a standalone spam test",
  { test_id: z.string().describe("The spam test ID") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.get(`/spam/tests/${test_id}`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "delete_spam_test",
  "Permanently delete a spam test",
  { test_id: z.string().describe("The spam test ID to delete") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.delete(`/spam/tests/${test_id}`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "get_spam_test_seed_list",
  "Get seed list email addresses for a seed-method spam test",
  { test_id: z.string().describe("The spam test ID") },
  async ({ test_id }) => {
    try {
      return ok(await eoa.get(`/spam/tests/${test_id}/seedlist`));
    } catch (e) {
      return err(e);
    }
  }
);

server.tool(
  "reserve_spam_seed_list",
  "Reserve seed list addresses before creating a seed-method spam test. Returns a key and address list.",
  async () => {
    try {
      return ok(await eoa.get("/spam/seedlist"));
    } catch (e) {
      return err(e);
    }
  }
);

// ---------------------------------------------------------------------------
// Test Search (unified across email + spam)
// ---------------------------------------------------------------------------

server.tool(
  "search_all_tests",
  "Search across all tests (email and spam) with filters. More filter options than the type-specific search tools.",
  {
    from: z.string().optional().describe("Start date"),
    to: z.string().optional().describe("End date"),
    subject: z.string().optional().describe("Exact subject match (case-insensitive)"),
    type: z
      .enum(["email-test", "spam-test"])
      .optional()
      .describe("Filter by test type"),
    results: z.number().optional().describe("Results per page (1-200)"),
    page: z.number().optional().describe("Page number"),
    customer_id: z.string().optional().describe("Enterprise: filter by customer ID"),
    reference_id: z.string().optional().describe("Enterprise: filter by reference ID"),
  },
  async (args) => {
    try {
      const params = new URLSearchParams();
      if (args.from) params.set("from", args.from);
      if (args.to) params.set("to", args.to);
      if (args.subject) params.set("subject", args.subject);
      if (args.type) params.set("type", args.type);
      if (args.results) params.set("results", String(args.results));
      if (args.page) params.set("page", String(args.page));
      if (args.customer_id) params.set("customer_id", args.customer_id);
      if (args.reference_id) params.set("reference_id", args.reference_id);
      const qs = params.toString();
      return ok(await eoa.get(`/tests${qs ? `?${qs}` : ""}`));
    } catch (e) {
      return err(e);
    }
  }
);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
