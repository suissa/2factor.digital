import { createHash } from "crypto";

export interface ProofRef {
  proof_id: string;
  public_key_id: string;
  dpop_token_ref: string;
  session_id: number;
}

export class Vault {
  private private_key: string = "secret_private_key_do_not_expose_1234567890";
  public session_id: number = 0;
  public is_healthy: boolean = true;

  constructor() {}

  recoverFromMutilation() {
    this.session_id += 1;
    this.is_healthy = true;
  }

  generateProof(payload: Uint8Array | string): ProofRef {
    if (payload === null || payload === undefined) {
      throw new Error("PoisonedPacket");
    }

    if (!this.is_healthy) {
      throw new Error("EnclaveMutilated");
    }

    const hash = createHash("sha256");
    hash.update(payload);
    const proof_id = hash.digest("hex");

    return {
      proof_id,
      public_key_id: "00000000000000000000000000000000",
      dpop_token_ref: "00000000000000000000000000000000",
      session_id: this.session_id,
    };
  }

  // Simulator helper to verify private key access attempt throws exposure error
  getPrivateKey() {
    throw new Error("ERROR_PRIVATE_KEY_EXPOSURE");
  }
}
