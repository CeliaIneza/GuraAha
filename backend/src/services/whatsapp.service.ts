import { env } from "../config/env";
import { normalizeInternationalPhone, isValidInternationalPhone } from "../utils/validators";

export interface BulkWhatsAppResult {
  configured: boolean;
  provider: string;
  total: number;
  sent: number;
  failed: number;
  error?: string;
}

function getEffectiveProvider(): "meta" | "twilio" | "webhook" | "none" {
  if (env.WHATSAPP_PROVIDER && env.WHATSAPP_PROVIDER !== "none") {
    return env.WHATSAPP_PROVIDER;
  }
  if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) return "meta";
  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_WHATSAPP_FROM) return "twilio";
  if (env.WHATSAPP_WEBHOOK_URL) return "webhook";
  return "none";
}

export class WhatsAppService {
  readonly provider = getEffectiveProvider();

  isConfigured(): boolean {
    if (this.provider === "meta") {
      return Boolean(env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN);
    }
    if (this.provider === "twilio") {
      return Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_WHATSAPP_FROM);
    }
    if (this.provider === "webhook") {
      return Boolean(env.WHATSAPP_WEBHOOK_URL);
    }
    return false;
  }

  private async fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async sendMessage(
    rawPhone: string,
    message: string
  ): Promise<{ success: boolean; recipient: string; error?: string }> {
    const e164 = normalizeInternationalPhone(rawPhone);
    if (!e164 || !isValidInternationalPhone(e164)) {
      return { success: false, recipient: rawPhone, error: `Invalid international phone number: ${rawPhone}` };
    }

    if (!this.isConfigured()) {
      return {
        success: false,
        recipient: e164,
        error: "WhatsApp API provider is not configured on the server.",
      };
    }

    try {
      if (this.provider === "meta") {
        const waDigits = e164.replace(/^\+/, "");
        const url = `https://graph.facebook.com/v20.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
        const payload = env.WHATSAPP_TEMPLATE_NAME
          ? {
              messaging_product: "whatsapp",
              to: waDigits,
              type: "template",
              template: {
                name: env.WHATSAPP_TEMPLATE_NAME,
                language: { code: env.WHATSAPP_TEMPLATE_LANG || "en" },
                components: [
                  {
                    type: "body",
                    parameters: [{ type: "text", text: message.slice(0, 1000) }],
                  },
                ],
              },
            }
          : {
              messaging_product: "whatsapp",
              recipient_type: "individual",
              to: waDigits,
              type: "text",
              text: { preview_url: true, body: message },
            };

        const res = await this.fetchWithTimeout(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          return { success: false, recipient: e164, error: `Meta WA ${res.status}: ${text.slice(0, 200)}` };
        }
        return { success: true, recipient: e164 };
      }

      if (this.provider === "twilio") {
        const fromVal = env.TWILIO_WHATSAPP_FROM!.startsWith("whatsapp:")
          ? env.TWILIO_WHATSAPP_FROM!
          : `whatsapp:${env.TWILIO_WHATSAPP_FROM!}`;
        const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
        const authHeader = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64");
        const body = new URLSearchParams({
          From: fromVal,
          To: `whatsapp:${e164}`,
          Body: message,
        });
        const res = await this.fetchWithTimeout(url, {
          method: "POST",
          headers: {
            Authorization: `Basic ${authHeader}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: body.toString(),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          return { success: false, recipient: e164, error: `Twilio ${res.status}: ${text.slice(0, 200)}` };
        }
        return { success: true, recipient: e164 };
      }

      if (this.provider === "webhook" && env.WHATSAPP_WEBHOOK_URL) {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (env.WHATSAPP_WEBHOOK_TOKEN) {
          headers.Authorization = `Bearer ${env.WHATSAPP_WEBHOOK_TOKEN}`;
        }
        const res = await this.fetchWithTimeout(env.WHATSAPP_WEBHOOK_URL, {
          method: "POST",
          headers,
          body: JSON.stringify({
            to: e164,
            phone: e164,
            message,
            body: message,
          }),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          return { success: false, recipient: e164, error: `Webhook ${res.status}: ${text.slice(0, 200)}` };
        }
        return { success: true, recipient: e164 };
      }

      return { success: false, recipient: e164, error: "Unsupported WhatsApp provider" };
    } catch (err) {
      return {
        success: false,
        recipient: e164,
        error: err instanceof Error ? err.message : "WhatsApp dispatch error",
      };
    }
  }

  async sendBulkMessages(recipients: string[], message: string): Promise<BulkWhatsAppResult> {
    const normalized = Array.from(
      new Set(
        recipients
          .map((r) => normalizeInternationalPhone(r))
          .filter((r) => isValidInternationalPhone(r))
      )
    );

    if (!this.isConfigured()) {
      return {
        configured: false,
        provider: this.provider,
        total: normalized.length,
        sent: 0,
        failed: normalized.length,
        error:
          "WhatsApp API provider is not configured (set WHATSAPP_PROVIDER & credentials in backend/.env).",
      };
    }

    if (normalized.length === 0) {
      return {
        configured: true,
        provider: this.provider,
        total: 0,
        sent: 0,
        failed: 0,
      };
    }

    let sent = 0;
    let failed = 0;
    let lastError: string | undefined;

    // Controlled concurrency batches of 5
    for (let i = 0; i < normalized.length; i += 5) {
      const batch = normalized.slice(i, i + 5);
      const results = await Promise.all(batch.map((phone) => this.sendMessage(phone, message)));
      for (const r of results) {
        if (r.success) sent++;
        else {
          failed++;
          if (r.error) lastError = r.error;
        }
      }
    }

    return {
      configured: true,
      provider: this.provider,
      total: normalized.length,
      sent,
      failed,
      error: lastError,
    };
  }
}
