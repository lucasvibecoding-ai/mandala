import { vatTreatment } from './vat-country';

const AIRTABLE_API = 'https://api.airtable.com/v0';

interface AirtableConfig {
  apiKey: string;
  baseId: string;
  projectId: string;
}

function getConfig(): AirtableConfig | null {
  const apiKey = process.env.AIRTABLE_API_KEY;
  const baseId = process.env.AIRTABLE_BASE_ID;
  const projectId = process.env.AIRTABLE_PROJECT_ID;
  if (!apiKey || !baseId || !projectId) return null;
  return { apiKey, baseId, projectId };
}

async function airtableFetch(
  config: AirtableConfig,
  path: string,
  init?: RequestInit
): Promise<Record<string, unknown>> {
  const res = await fetch(`${AIRTABLE_API}/${config.baseId}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Airtable ${res.status}: ${errText}`);
  }
  return res.json() as Promise<Record<string, unknown>>;
}

function escapeFormulaString(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

async function findCustomerIdByEmail(
  config: AirtableConfig,
  email: string
): Promise<string | null> {
  const formula = `LOWER({Email})=LOWER("${escapeFormulaString(email)}")`;
  const data = (await airtableFetch(
    config,
    `Customers?filterByFormula=${encodeURIComponent(formula)}&maxRecords=1`
  )) as { records: Array<{ id: string }> };
  return data.records[0]?.id ?? null;
}

async function createCustomer(
  config: AirtableConfig,
  email: string,
  firstName?: string
): Promise<string> {
  const fields: Record<string, string> = { Email: email };
  if (firstName) fields['First Name'] = firstName;
  const data = (await airtableFetch(config, 'Customers', {
    method: 'POST',
    body: JSON.stringify({ fields, typecast: true }),
  })) as { id: string };
  return data.id;
}

async function upsertCustomer(
  config: AirtableConfig,
  email: string,
  firstName?: string
): Promise<string> {
  const existing = await findCustomerIdByEmail(config, email);
  if (existing) return existing;
  return createCustomer(config, email, firstName);
}

async function findPurchaseIdByTransactionId(
  config: AirtableConfig,
  transactionId: string
): Promise<string | null> {
  const formula = `{Transaction ID}="${escapeFormulaString(transactionId)}"`;
  const data = (await airtableFetch(
    config,
    `Purchases?filterByFormula=${encodeURIComponent(formula)}&maxRecords=1`
  )) as { records: Array<{ id: string }> };
  return data.records[0]?.id ?? null;
}

interface RecordPurchaseInput {
  transactionId: string;
  date: Date;
  amount: number;
  /** Stripe, or PayPal when the buyer paid with PayPal (even through Stripe) */
  provider: string;
  email: string;
  firstName?: string;
  includeAddon?: boolean;
  currency?: string;
  /** ISO-2 country the sale is attributed to; decides the VAT included in `amount`. */
  buyerCountry?: string | null;
  /** The buyer's other address when checkout and PayPal disagree (see below). */
  secondEmail?: string | null;
  /**
   * Direct PayPal (lib/paypal-direct.ts): a sale by a DIFFERENT seller than LH, so it is
   * never fiscalized and carries no LH VAT. Writes Fiscalized = "No" at creation (which also
   * keeps it out of the fiscalization queue view, "Fiscalized is empty") and no VAT Rate.
   */
  notFiscalized?: boolean;
}

export async function recordPurchase(input: RecordPurchaseInput): Promise<void> {
  const config = getConfig();
  if (!config) {
    console.warn('Airtable not configured (env vars missing) — skipping recordPurchase');
    return;
  }
  try {
    const existing = await findPurchaseIdByTransactionId(config, input.transactionId);
    if (existing) {
      console.log(`Airtable: purchase ${input.transactionId} already exists (${existing}), skipping`);
      return;
    }

    const customerId = await upsertCustomer(config, input.email, input.firstName);

    const fields: Record<string, unknown> = {
      'Transaction ID': input.transactionId,
      Date: input.date.toISOString(),
      Amount: input.amount,
      Status: 'Paid',
      'Payment Provider': input.provider,
      Project: [config.projectId],
      Customer: [customerId],
      Currency: (input.currency || 'usd').toLowerCase(),
      // Country + the VAT rate already included in Amount, so the revenue tables can show
      // money net of VAT. Left blank when no country resolved, and 0 before the VAT era —
      // a blank rate means "no VAT", which is every sale before 2026-09-22.
      ...(input.notFiscalized ? { Fiscalized: 'No' } : {}),
      ...(input.buyerCountry && !input.notFiscalized
        ? {
            'Buyer Country': input.buyerCountry,
            'VAT Rate': vatTreatment(input.buyerCountry).rate,
          }
        : {}),
    };
    // Only sites that sell an add-on pass includeAddon. The shared base's "Includes Pack"
    // checkbox may not exist yet, so if Airtable rejects it as unknown, record the purchase
    // without it rather than lose the whole row.
    if (input.includeAddon !== undefined) {
      fields['Includes Pack'] = !!input.includeAddon;
    }
    // The Customer link stays the PAYER's address so accounting and the fiscal
    // invoice keep matching. When the buyer typed a different address at checkout,
    // that one goes here so support can find them by either.
    if (input.secondEmail) {
      fields['Second Email'] = input.secondEmail;
    }
    // These two columns may not exist in the shared base yet. If Airtable rejects
    // one as unknown, record the purchase without them rather than lose the row.
    const optional = ['Includes Pack', 'Second Email'];
    try {
      await airtableFetch(config, 'Purchases', {
        method: 'POST',
        body: JSON.stringify({ fields, typecast: true }),
      });
    } catch (err) {
      const present = optional.filter((k) => k in fields);
      if (present.length > 0 && /UNKNOWN_FIELD_NAME|Includes Pack|Second Email/i.test(String(err))) {
        for (const k of present) delete fields[k];
        await airtableFetch(config, 'Purchases', {
          method: 'POST',
          body: JSON.stringify({ fields, typecast: true }),
        });
        console.warn(`Airtable: missing field(s) ${present.join(', ')} — recorded purchase without them`);
      } else {
        throw err;
      }
    }

    console.log(`Airtable: recorded purchase ${input.transactionId} for ${input.email}`);
  } catch (err) {
    console.error('Airtable recordPurchase error:', err);
  }
}

// ---- Gift orders (owner 2026-11-23): the gift columns in Purchases, written AFTER the purchase
// row exists and in their own request, so a missing column can never cost the purchase row.
//   Gift (checkbox), Gift To (email), Gift Recipient Name, Gift Send At (date+time, GMT),
//   Gift Send Local (text), Gift Sent (checkbox), Gift Sent At (date+time).

//   Gift Send Time (text, "Fri Dec 25, 8:00 am, Europe/London") and Gift Timezone (text, "Europe/London"):
//   owner 2026-12-01, "so there cant be any confusion".

/** The send time in their chosen time zone, e.g. "Fri Dec 25, 8:00 am, Europe/London". */
export function exactSendTime(at: Date, tz: string): string {
  try {
    const p: Record<string, string> = {};
    for (const x of new Intl.DateTimeFormat('en-US', {
      timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
    }).formatToParts(at)) p[x.type] = x.value;
    return `${p.weekday} ${p.month} ${p.day}, ${p.hour}:${p.minute} ${(p.dayPeriod || '').toLowerCase()}, ${tz}`;
  } catch {
    return `${at.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }
}

/** PATCH gift columns; a column that doesn't exist yet is skipped (Airtable would reject the whole request). */
async function patchGiftFields(config: AirtableConfig, id: string, fields: Record<string, unknown>): Promise<void> {
  const f = { ...fields };
  for (let i = 0; i < 12 && Object.keys(f).length; i++) {
    try {
      await airtableFetch(config, `Purchases/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: f }) });
      return;
    } catch (err) {
      const m = String(err).match(/Unknown field name: \\?"([^"\\]+)\\?"/);
      if (!m || !(m[1] in f)) throw err;
      console.warn(`Airtable: no "${m[1]}" column in Purchases yet, skipped`);
      delete f[m[1]];
    }
  }
}

export async function recordGiftFields(
  transactionId: string,
  gift: { to: string; name: string; sendAt: Date; sendLocal: string; sentAt: Date | null; immediate: boolean; tz: string },
): Promise<void> {
  const config = getConfig();
  if (!config) return;
  try {
    const id = await findPurchaseIdByTransactionId(config, transactionId);
    if (!id) return;
    await patchGiftFields(config, id, {
      Gift: true,
      'Gift To': gift.to,
      'Gift Recipient Name': gift.name,
      'Gift Send At': gift.sendAt.toISOString(),
      'Gift Send Local': gift.sendLocal || 'Immediately',
      'Gift Send Time': gift.immediate ? 'Immediately' : exactSendTime(gift.sendAt, gift.tz),
      'Gift Timezone': gift.immediate ? 'Immediately' : gift.tz,
      'Gift Sent': !!gift.sentAt,
      ...(gift.sentAt ? { 'Gift Sent At': gift.sentAt.toISOString() } : {}),
    });
  } catch (err) {
    console.error('Airtable gift fields failed (columns created yet?):', err);
  }
}

export async function markGiftSentInAirtable(transactionId: string): Promise<void> {
  const config = getConfig();
  if (!config) return;
  const id = await findPurchaseIdByTransactionId(config, transactionId);
  if (!id) return;
  await patchGiftFields(config, id, { 'Gift Sent': true, 'Gift Sent At': new Date().toISOString() });
}
