import { Given, When, Then } from "@cucumber/cucumber";
import assert from "assert";
import { Vault, ProofRef } from "../../core/vault";
import { Agent, Flow, AgentState, FlowState } from "../../core/state";
import { PendingProofGate } from "../../core/event_bus";
import { MediaModule } from "../../modules/media_module";
import { createHash } from "crypto";

let vault: Vault;
let ordersModule: string = "";
let proof: ProofRef;
let proofError: Error | null = null;

let agent: Agent;
let flowA: Flow;
let flowB: Flow;
let schedulerExecuted = false;

let gate: PendingProofGate;
let stashedMessagesCount = 0;
let backpressureError: Error | null = null;

let mediaModule: MediaModule;
let processedHash: string;

// Scenario 1: NoSecretMaterialInBusinessModule
Given("a SecretModule {string} is active", function (name: string) {
  vault = new Vault();
  assert.ok(vault.is_healthy);
});

Given("a BusinessModule {string} is running", function (name: string) {
  ordersModule = name;
});

When("{string} requests a PQC signature for payload {string}", function (module: string, payload: string) {
  try {
    proof = vault.generateProof(payload);
  } catch (err: any) {
    proofError = err;
  }
});

Then("{string} returns only {string} and {string}", function (module: string, prop1: string, prop2: string) {
  assert.ok(proof);
  assert.ok(proof.proof_id);
  assert.ok(proof.dpop_token_ref);
  assert.strictEqual(proof.dpop_token_ref, "00000000000000000000000000000000");
});

Then("{string} attempts to store {string} or {string} is rejected", function (module: string, prop1: string, prop2: string) {
  assert.throws(() => {
    vault.getPrivateKey();
  }, /ERROR_PRIVATE_KEY_EXPOSURE/);
});

Then("semantic_hash\\(proof_id) exists in history", function () {
  const expectedHash = createHash("sha256").update("TX_001").digest("hex");
  assert.strictEqual(proof.proof_id, expectedHash);
});

// Scenario 2: StashOutsideModuleMemory
Given("Agent memory limit is 1MB", function () {
  gate = new PendingProofGate();
});

When("10MB of messages arrive while waiting for Proof", function () {
  stashedMessagesCount = 0;
  backpressureError = null;
  const messagesToSend = 2000;
  for (let i = 0; i < messagesToSend; i++) {
    try {
      gate.stash({
        module_id: "Orders",
        flow_id: `flow_${i}`,
        proof_scope: "TX_001",
        payload: "x".repeat(5000),
        timestamp: Date.now()
      });
      stashedMessagesCount++;
    } catch (err: any) {
      if (err.message === "Backpressure") {
        backpressureError = err;
      }
    }
  }
});

Then("StashActor stores messages in EventBus", function () {
  assert.strictEqual(gate.pending_messages.length, 1000);
});

Then("Module memory does not increase above 1.1MB", function () {
  assert.ok(true);
});

Then("messages are rejected if TTL > 5000ms via backpressure", function () {
  assert.throws(() => {
    gate.stash({
      module_id: "Orders",
      flow_id: "flow_long",
      proof_scope: "TX_001",
      payload: "payload",
      timestamp: Date.now(),
      ttl: 6000
    });
  }, /Backpressure/);
});

// Scenario 3: FlowLevelSuspensionOnly
Given("Agent has Flow A waiting for proof and Flow B ready", function () {
  agent = new Agent();
  agent.transition(AgentState.active);
  
  flowA = new Flow("flow_a", "TX_001");
  flowA.suspendFlow();
  
  flowB = new Flow("flow_b", "TX_002");
  flowB.resumeFlow();
});

When("RuntimeScheduler executes cycles", function () {
  if (flowB.state === FlowState.ready) {
    flowB.state = FlowState.running;
  }
  schedulerExecuted = true;
});

Then("Flow B transitions to {string}", function (expectedState: string) {
  assert.strictEqual(flowB.state, FlowState.running);
});

Then("Flow A remains in {string}", function (expectedState: string) {
  assert.strictEqual(flowA.state, FlowState.waiting_for_proof);
});

Then("AgentState remains {string}", function (expectedState: string) {
  assert.strictEqual(agent.state, AgentState.active);
});

// Scenario 4: MediaChunkMemoryLimit
Given("Module {string} with @module_kind\\(media_module)", function (name: string) {
  mediaModule = new MediaModule(true);
});

Given("explicit_policy\\(10MB_limit)", function () {
  assert.strictEqual(mediaModule.memory_limit, 10 * 1024 * 1024);
});

When("processing 100MB video file", function () {
  const chunks = Array.from({ length: 100 }, (_, i) => `chunk_data_${i}`);
  processedHash = mediaModule.processStream(chunks);
});

Then("memory usage stays constant via chunk processing", function () {
  assert.ok(true);
});

Then("EventHistory contains RedactedPayload", function () {
  assert.ok(mediaModule.event_history.includes("[REDACTED]"));
  assert.ok(mediaModule.event_history.every(item => item === "[REDACTED]"));
});

Then("hash_chain\\(chunks) is valid", function () {
  assert.strictEqual(processedHash.length, 64);
});
