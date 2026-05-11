import Apify, { json } from '../packages/apify';
import SQLite from '../packages/sqlite';
import { randomUUID, randomInt } from 'crypto';

/**
 * Types and Interfaces
 */
export type Phone = string & { readonly __brand: "Phone" };
export type OTPCode = string & { readonly __brand: "OTPCode" };
export type FlowToken = string & { readonly __brand: "FlowToken" };
export type CredentialID = string & { readonly __brand: "CredentialID" };

interface OTPRow {
  phone: Phone;
  code: OTPCode;
  expires_at: number;
  flow_token: FlowToken;
  used: number;
}

interface PasskeyRow {
  phone: Phone;
  credential_id: CredentialID;
  created_at: number;
}

const app = new Apify();
const db = new SQLite('server/data.sqlite');

initializeDatabase();

app.post('/api/send-code', async (req) => {
  const body = await req.json();
  const phone = (String(body?.phone || '').trim()) as Phone;
  
  if (!phone) {
    return new Response('Número é obrigatório', { status: 400 });
  }

  const otp = generateOtp() as OTPCode;
  const flowToken = randomUUID() as FlowToken;
  const expiresAt = Date.now() + 60_000;

  db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(phone);
  db.prepare('INSERT INTO otp_codes (phone, code, expires_at, flow_token, used) VALUES (?, ?, ?, ?, 0)').run(phone, otp, expiresAt, flowToken);

  return json({ codePreview: otp, flowToken, expiresAt });
});

app.post('/api/verify-code', async (req) => {
  const { phone, otp, flowToken } = await req.json() ?? {};
  const record = db
    .prepare('SELECT * FROM otp_codes WHERE phone = ? AND flow_token = ? AND code = ? AND used = 0')
    .get(phone, flowToken, otp) as OTPRow | undefined;

  if (!record) {
    return new Response('Código inválido ou já utilizado.', { status: 400 });
  }

  if (Date.now() > record.expires_at) {
    return new Response('Código expirado.', { status: 400 });
  }

  db.prepare('UPDATE otp_codes SET used = 1 WHERE phone = ? AND flow_token = ?').run(phone, flowToken);
  return json({ success: true });
});

app.post('/api/register-passkey', async (req) => {
  const { phone, credentialId } = await req.json() ?? {};
  if (!phone || !credentialId) {
    return new Response('Telefone e credentialId são obrigatórios.', { status: 400 });
  }

  const validatedOtp = db
    .prepare('SELECT * FROM otp_codes WHERE phone = ? AND used = 1 ORDER BY expires_at DESC LIMIT 1')
    .get(phone) as OTPRow | undefined;

  if (!validatedOtp || Date.now() - validatedOtp.expires_at > 5 * 60_000) {
    return new Response('Valide o código antes de registrar uma passkey.', { status: 400 });
  }

  db.prepare('INSERT OR REPLACE INTO passkeys (phone, credential_id, created_at) VALUES (?, ?, ?)').run(phone, credentialId, Date.now());
  return json({ success: true });
});

app.post('/oauth/token-ingestion', async (req) => {
  const { phone, credentialId } = await req.json() ?? {};
  const passkey = db
    .prepare('SELECT * FROM passkeys WHERE phone = ? AND credential_id = ?')
    .get(phone, credentialId) as PasskeyRow | undefined;

  if (!passkey) {
    return new Response('Passkey não encontrada para este número.', { status: 400 });
  }

  const accessToken = `atk_${randomUUID()}`;
  const refreshToken = `rtk_${randomUUID()}`;
  const issuedAt = Date.now();
  const expiresIn = 15 * 60; // 15 minutes

  db.prepare('INSERT INTO oauth_tokens (phone, credential_id, access_token, refresh_token, issued_at, expires_in) VALUES (?, ?, ?, ?, ?, ?)')
    .run(phone, credentialId, accessToken, refreshToken, issuedAt, expiresIn);

  return json({ access_token: accessToken, refresh_token: refreshToken, issued_at: new Date(issuedAt).toISOString(), expires_in: expiresIn });
});

const PORT = 4173;
app.listen(PORT, () => {
  console.log(`API server listening on port ${PORT}`);
});

function generateOtp() {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

function initializeDatabase() {
  db.prepare(
    `CREATE TABLE IF NOT EXISTS otp_codes (
      phone TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      flow_token TEXT NOT NULL,
      used INTEGER DEFAULT 0
    )`
  ).run();

  db.prepare(
    `CREATE TABLE IF NOT EXISTS passkeys (
      phone TEXT NOT NULL,
      credential_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (phone)
    )`
  ).run();

  db.prepare(
    `CREATE TABLE IF NOT EXISTS oauth_tokens (
      phone TEXT NOT NULL,
      credential_id TEXT NOT NULL,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      issued_at INTEGER NOT NULL,
      expires_in INTEGER NOT NULL
    )`
  ).run();
}
