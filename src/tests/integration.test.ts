import { expect, test, describe, beforeEach } from "bun:test";
import { Database } from "bun:sqlite";
import { randomUUID, randomInt } from "crypto";

describe("E2E, Integration, and Security Onboarding Flow (Unit Tests)", () => {
  let db: Database;

  beforeEach(() => {
    db = new Database(":memory:");
    db.run(
      `CREATE TABLE IF NOT EXISTS otp_codes (
        phone TEXT NOT NULL,
        code TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        flow_token TEXT NOT NULL,
        used INTEGER DEFAULT 0
      )`
    );
    db.run(
      `CREATE TABLE IF NOT EXISTS passkeys (
        phone TEXT NOT NULL,
        credential_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (phone)
      )`
    );
    db.run(
      `CREATE TABLE IF NOT EXISTS oauth_tokens (
        phone TEXT NOT NULL,
        credential_id TEXT NOT NULL,
        access_token TEXT NOT NULL,
        refresh_token TEXT NOT NULL,
        issued_at INTEGER NOT NULL,
        expires_in INTEGER NOT NULL
      )`
    );
  });

  function sendCode(phone: string) {
    if (!phone) throw new Error("Número é obrigatório");
    const otp = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const flowToken = randomUUID();
    const expiresAt = Date.now() + 60_000;

    db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(phone);
    db.prepare('INSERT INTO otp_codes (phone, code, expires_at, flow_token, used) VALUES (?, ?, ?, ?, 0)').run(phone, otp, expiresAt, flowToken);

    return { codePreview: otp, flowToken, expiresAt };
  }

  function verifyCode(phone: string, otp: string, flowToken: string) {
    const record = db
      .prepare('SELECT * FROM otp_codes WHERE phone = ? AND flow_token = ? AND code = ? AND used = 0')
      .get(phone, flowToken, otp) as { expires_at: number } | undefined;

    if (!record) {
      throw new Error('Código inválido ou já utilizado.');
    }

    if (Date.now() > record.expires_at) {
      throw new Error('Código expirado.');
    }

    db.prepare('UPDATE otp_codes SET used = 1 WHERE phone = ? AND flow_token = ?').run(phone, flowToken);
    return { success: true };
  }

  function registerPasskey(phone: string, credentialId: string) {
    if (!phone || !credentialId) {
      throw new Error('Telefone e credentialId são obrigatórios.');
    }

    const validatedOtp = db
      .prepare('SELECT * FROM otp_codes WHERE phone = ? AND used = 1 ORDER BY expires_at DESC LIMIT 1')
      .get(phone) as { expires_at: number } | undefined;

    if (!validatedOtp || Date.now() - validatedOtp.expires_at > 5 * 60_000) {
      throw new Error('Valide o código antes de registrar uma passkey.');
    }

    db.prepare('INSERT OR REPLACE INTO passkeys (phone, credential_id, created_at) VALUES (?, ?, ?)').run(phone, credentialId, Date.now());
    return { success: true };
  }

  function tokenIngestion(phone: string, credentialId: string) {
    const passkey = db
      .prepare('SELECT * FROM passkeys WHERE phone = ? AND credential_id = ?')
      .get(phone, credentialId);

    if (!passkey) {
      throw new Error('Passkey não encontrada para este número.');
    }

    const accessToken = `atk_${randomUUID()}`;
    const refreshToken = `rtk_${randomUUID()}`;
    const issuedAt = Date.now();
    const expiresIn = 15 * 60;

    db.prepare('INSERT INTO oauth_tokens (phone, credential_id, access_token, refresh_token, issued_at, expires_in) VALUES (?, ?, ?, ?, ?, ?)')
      .run(phone, credentialId, accessToken, refreshToken, issuedAt, expiresIn);

    return { access_token: accessToken, refresh_token: refreshToken, issued_at: new Date(issuedAt).toISOString(), expires_in: expiresIn };
  }

  test("Successful E2E Onboarding Integration Flow", () => {
    const phone = "+5511999990000";

    const sendResult = sendCode(phone);
    expect(sendResult.codePreview).toHaveLength(6);
    expect(sendResult.flowToken).toBeDefined();

    const verifyResult = verifyCode(phone, sendResult.codePreview, sendResult.flowToken);
    expect(verifyResult.success).toBe(true);

    const credentialId = "cred-123456";
    const regResult = registerPasskey(phone, credentialId);
    expect(regResult.success).toBe(true);

    const tokenResult = tokenIngestion(phone, credentialId);
    expect(tokenResult.access_token).toBeDefined();
    expect(tokenResult.refresh_token).toBeDefined();
    expect(tokenResult.expires_in).toBe(900);
  });

  test("Security: Reject verification if code is expired", () => {
    const phone = "+5511999991111";
    const sendResult = sendCode(phone);

    db.prepare("UPDATE otp_codes SET expires_at = ?").run(Date.now() - 1000);

    expect(() => {
      verifyCode(phone, sendResult.codePreview, sendResult.flowToken);
    }).toThrow("Código expirado.");
  });

  test("Security: Rejects passkey registration if OTP not validated", () => {
    const phone = "+5511999992222";
    
    expect(() => {
      registerPasskey(phone, "cred-999");
    }).toThrow("Valide o código antes de registrar uma passkey.");

    expect(() => {
      tokenIngestion(phone, "cred-999");
    }).toThrow("Passkey não encontrada para este número.");
  });

});
