import { Given, When, Then } from "@cucumber/cucumber";
import assert from "assert";
import { Database } from "bun:sqlite";
import { randomUUID, randomInt } from "crypto";

let db: Database;

let ui: {
  step: 'whatsapp' | 'passkey' | 'profile';
  phone: string;
  otp: string;
  flowToken: string;
  status: string | null;
  loading: boolean;
  expiresAt: number | null;
  tokenPreview: any | null;
};

async function mockSendCode(phone: string) {
  if (!phone) {
    throw new Error("Número é obrigatório");
  }
  const otp = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const flowToken = randomUUID();
  const expiresAt = Date.now() + 60_000;

  db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(phone);
  db.prepare('INSERT INTO otp_codes (phone, code, expires_at, flow_token, used) VALUES (?, ?, ?, ?, 0)').run(phone, otp, expiresAt, flowToken);

  return { codePreview: otp, flowToken, expiresAt };
}

async function mockVerifyCode(phone: string, otp: string, flowToken: string) {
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

async function mockRegisterPasskey(phone: string, credentialId: string) {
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

async function mockTokenIngestion(phone: string, credentialId: string) {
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

Given("the User UI is on the {string} step", function (step: 'whatsapp' | 'passkey' | 'profile') {
  ui = {
    step,
    phone: '',
    otp: '',
    flowToken: '',
    status: null,
    loading: false,
    expiresAt: null,
    tokenPreview: null
  };
});

Given("the backend database is clean", function () {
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

When("the user enters phone number {string}", function (phone: string) {
  ui.phone = phone;
});

When("clicks the {string} button", async function (buttonName: string) {
  ui.loading = true;
  ui.status = null;
  try {
    if (buttonName === "Send code") {
      const result = await mockSendCode(ui.phone);
      ui.flowToken = result.flowToken;
      ui.expiresAt = result.expiresAt;
      ui.otp = result.codePreview;
      ui.status = `Código enviado. Dica: ${result.codePreview}`;
    } else if (buttonName === "Validate") {
      await mockVerifyCode(ui.phone, ui.otp, ui.flowToken);
      ui.status = 'Código validado! Prossiga para registrar a passkey.';
      ui.step = 'passkey';
    }
  } catch (err: any) {
    ui.status = err.message;
  } finally {
    ui.loading = false;
  }
});

Then("the UI displays a valid OTP code and expires duration", function () {
  assert.ok(ui.otp);
  assert.ok(ui.expiresAt);
  assert.ok(ui.status?.includes("Código enviado"));
});

Then("the user enters the correct OTP code", function () {
  assert.ok(ui.otp);
});

Then("the UI transitions to the {string} step", function (expectedStep: 'whatsapp' | 'passkey' | 'profile') {
  assert.strictEqual(ui.step, expectedStep);
});

When("the user clicks the {string} button", async function (buttonName: string) {
  if (buttonName === "Register passkey") {
    ui.loading = true;
    ui.status = null;
    try {
      const credentialId = `simulado-${randomUUID()}`;
      await mockRegisterPasskey(ui.phone, credentialId);
      const token = await mockTokenIngestion(ui.phone, credentialId);
      ui.tokenPreview = token;
      ui.status = 'Passkey criada e ingestão de token concluída.';
      ui.step = 'profile';
    } catch (err: any) {
      ui.status = err.message;
    } finally {
      ui.loading = false;
    }
  }
});

Then("the UI displays the phone number {string}", function (expectedPhone: string) {
  assert.strictEqual(ui.phone, expectedPhone);
});

Then("the UI displays active Passkey status", function () {
  const row = db.prepare("SELECT * FROM passkeys WHERE phone = ?").get(ui.phone);
  assert.ok(row);
});

Then("the UI displays the OAuth2.1 access and refresh tokens", function () {
  assert.ok(ui.tokenPreview);
  assert.ok(ui.tokenPreview.access_token);
  assert.ok(ui.tokenPreview.refresh_token);
});

Given("the user has requested an OTP code for phone {string}", async function (phone: string) {
  ui.phone = phone;
  const result = await mockSendCode(phone);
  ui.flowToken = result.flowToken;
  ui.otp = result.codePreview;
  ui.expiresAt = result.expiresAt;
});

When("{int} seconds pass", function (seconds: number) {
  db.prepare("UPDATE otp_codes SET expires_at = ? WHERE phone = ?").run(Date.now() - 1000, ui.phone);
});

When("the user attempts to validate the expired OTP code", async function () {
  ui.loading = true;
  ui.status = null;
  try {
    await mockVerifyCode(ui.phone, ui.otp, ui.flowToken);
  } catch (err: any) {
    ui.status = err.message;
  } finally {
    ui.loading = false;
  }
});

Then("the system rejects the verification with error {string}", function (expectedError: string) {
  assert.strictEqual(ui.status, expectedError);
});

Then("the UI remains on the {string} step", function (expectedStep: string) {
  assert.strictEqual(ui.step, expectedStep);
});

When("a malicious client attempts to register a passkey for {string} without validated OTP", async function (phone: string) {
  ui.phone = phone;
  ui.status = null;
  try {
    await mockRegisterPasskey(phone, "fake-credential-id");
  } catch (err: any) {
    ui.status = err.message;
  }
});

Then("the backend rejects the registration with error {string}", function (expectedError: string) {
  assert.strictEqual(ui.status, expectedError);
});

Then("the system prevents OAuth token ingestion for {string}", async function (phone: string) {
  const row = db.prepare('SELECT * FROM passkeys WHERE phone = ?').get(phone);
  assert.ok(!row);
  
  await assert.rejects(async () => {
    await mockTokenIngestion(phone, "fake-credential-id");
  }, /Passkey não encontrada/);
});
