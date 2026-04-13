const BASE_URL = "https://api.emailonacid.com/v5";

export class EmailOnAcidClient {
  private authHeader: string;

  constructor(apiKey: string, accountPassword: string) {
    const encoded = Buffer.from(`${apiKey}:${accountPassword}`).toString(
      "base64"
    );
    this.authHeader = `Basic ${encoded}`;
  }

  private async request(
    method: string,
    path: string,
    body?: unknown
  ): Promise<unknown> {
    const url = `${BASE_URL}${path}`;
    const headers: Record<string, string> = {
      Authorization: this.authHeader,
      Accept: "application/json",
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(
        `Email on Acid API returned non-JSON response (${res.status}): ${text.slice(0, 500)}`
      );
    }

    if (!res.ok) {
      const msg =
        typeof json === "object" && json !== null && "error" in json
          ? JSON.stringify((json as { error: unknown }).error)
          : text.slice(0, 500);
      throw new Error(`Email on Acid API error (${res.status}): ${msg}`);
    }

    return json;
  }

  get(path: string): Promise<unknown> {
    return this.request("GET", path);
  }

  post(path: string, body: unknown): Promise<unknown> {
    return this.request("POST", path, body);
  }

  put(path: string, body: unknown): Promise<unknown> {
    return this.request("PUT", path, body);
  }

  delete(path: string): Promise<unknown> {
    return this.request("DELETE", path);
  }
}
