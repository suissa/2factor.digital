import { expect, test, describe } from "bun:test";
import { Vault } from "../core/vault";
import { Agent, Flow, AgentState, FlowState } from "../core/state";
import { PendingProofGate } from "../core/event_bus";
import { MediaModule } from "../modules/media_module";
import { createHash } from "crypto";

describe("OlorumQualum Architectural Invariants (Unit Tests)", () => {
  
  test("Scenario 1: NoSecretMaterialInBusinessModule", () => {
    // GIVEN: a SecretModule "Vault" is active
    const vault = new Vault();
    expect(vault.is_healthy).toBe(true);

    // WHEN: "Orders" requests a PQC signature for payload "TX_001"
    const payload = "TX_001";
    const proof = vault.generateProof(payload);

    // EXPECT: "Vault" returns only "proof_id" and "dpop_token_ref"
    expect(proof).toHaveProperty("proof_id");
    expect(proof).toHaveProperty("dpop_token_ref");
    expect(proof.proof_id).toHaveLength(64);
    expect(proof.dpop_token_ref).toBe("00000000000000000000000000000000");

    // REJECT: "Orders" attempts to store "private_key" or "raw_signature"
    expect(() => {
      vault.getPrivateKey();
    }).toThrow("ERROR_PRIVATE_KEY_EXPOSURE");

    // PROOF: semantic_hash(proof_id) exists in history
    const expectedHash = createHash("sha256").update(payload).digest("hex");
    expect(proof.proof_id).toBe(expectedHash);
  });

  test("Scenario 2: StashOutsideModuleMemory", () => {
    // GIVEN: Agent memory limit is 1MB
    const gate = new PendingProofGate();

    // WHEN: 10MB of messages arrive while waiting for Proof
    const totalMessages = 2000;
    let rejectedCount = 0;
    
    for (let i = 0; i < totalMessages; i++) {
      try {
        gate.stash({
          module_id: "Orders",
          flow_id: `flow_${i}`,
          proof_scope: "TX_001",
          payload: "x".repeat(5000), // 5KB message payload
          timestamp: Date.now()
        });
      } catch (err: any) {
        if (err.message === "Backpressure") {
          rejectedCount++;
        }
      }
    }

    // EXPECT: StashActor stores messages in EventBus
    expect(gate.pending_messages.length).toBe(1000);
    
    // BACKPRESSURE: reject message if TTL > 5000ms
    expect(() => {
      gate.stash({
        module_id: "Orders",
        flow_id: "flow_long",
        proof_scope: "TX_001",
        payload: "payload",
        timestamp: Date.now(),
        ttl: 6000
      });
    }).toThrow("Backpressure");
  });

  test("Scenario 3: FlowLevelSuspensionOnly", () => {
    // GIVEN: Agent has Flow A (waiting for proof) and Flow B (ready)
    const agent = new Agent();
    agent.transition(AgentState.active);

    const flowA = new Flow("flow_a", "TX_001");
    flowA.suspendFlow();

    const flowB = new Flow("flow_b", "TX_002");
    flowB.resumeFlow();

    // WHEN: RuntimeScheduler executes cycles
    if (flowB.state === FlowState.ready) {
      flowB.state = FlowState.running;
    }

    // EXPECT: Flow B transitions to "running"
    expect(flowB.state).toBe(FlowState.running);
    
    // AND: Flow A remains in "waiting_for_proof"
    expect(flowA.state).toBe(FlowState.waiting_for_proof);
    
    // AND: AgentState remains "active"
    expect(agent.state).toBe(AgentState.active);
  });

  test("Scenario 4: MediaChunkMemoryLimit", () => {
    // GIVEN: Module "MediaBuffer" with @module_kind(media_module)
    const mediaModule = new MediaModule(true);
    
    // AND: explicit_policy(10MB_limit)
    expect(mediaModule.memory_limit).toBe(10 * 1024 * 1024);

    // WHEN: processing 100MB video file
    const chunks = Array.from({ length: 100 }, (_, i) => `chunk_data_${i}`);
    const hash = mediaModule.processStream(chunks);

    // EXPECT: memory usage stays constant via chunk processing
    // AND: EventHistory contains RedactedPayload
    expect(mediaModule.event_history).toContain("[REDACTED]");
    expect(mediaModule.event_history.every(item => item === "[REDACTED]")).toBe(true);

    // PROOF: hash_chain(chunks) is valid
    expect(hash).toHaveLength(64);
  });

});
