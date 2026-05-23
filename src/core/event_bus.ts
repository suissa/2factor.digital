export interface Message {
  module_id: string;
  flow_id: string;
  proof_scope: string;
  payload: string;
  timestamp: number;
  ttl?: number;
}

export class PendingProofGate {
  public pending_messages: Message[] = [];

  constructor() {}

  stash(msg: Message) {
    if (this.pending_messages.length >= 1000) {
      throw new Error("Backpressure");
    }
    if (msg.ttl !== undefined && msg.ttl > 5000) {
      throw new Error("Backpressure");
    }
    this.pending_messages.push(msg);
  }

  release(proof_scope: string): void {
    this.pending_messages = this.pending_messages.filter(msg => msg.proof_scope !== proof_scope);
  }
}
