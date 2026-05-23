Feature: OlorumQualum Architectural Invariants

  Scenario: NoSecretMaterialInBusinessModule
    Given a SecretModule "Vault" is active for NoSecretMaterialInBusinessModule
    And a BusinessModule "Orders" is running for NoSecretMaterialInBusinessModule
    When "Orders" requests a PQC signature for payload "TX_001" in NoSecretMaterialInBusinessModule
    Then "Vault" returns only "proof_id" and "dpop_token_ref" in NoSecretMaterialInBusinessModule
    And "Orders" attempts to store "private_key" or "raw_signature" in NoSecretMaterialInBusinessModule is rejected
    And semantic_hash(proof_id) exists in history of NoSecretMaterialInBusinessModule
    And client receives signature reference and verifies integration for NoSecretMaterialInBusinessModule
    And enclave memory isolation prevents raw private key leakage in NoSecretMaterialInBusinessModule
    And a load test of 1000000 ops with 512KBs is executed for NoSecretMaterialInBusinessModule
    And we measure benchmark metrics ops/s, RAM used, and CPU used for NoSecretMaterialInBusinessModule

  Scenario: StashOutsideModuleMemory
    Given Agent memory limit is 1MB for StashOutsideModuleMemory
    When 10MB of messages arrive while waiting for Proof in StashOutsideModuleMemory
    Then StashActor stores messages in EventBus for StashOutsideModuleMemory
    And Module memory does not increase above 1.1MB in StashOutsideModuleMemory
    And messages are rejected if TTL > 5000ms in StashOutsideModuleMemory via backpressure
    And messages are buffered on EventBus and released sequentially in StashOutsideModuleMemory
    And memory exhaustion attempt does not crash the agent in StashOutsideModuleMemory
    And a load test of 20GB is executed for StashOutsideModuleMemory
    And a stress test of 1000000 messages with 10% valids is executed for StashOutsideModuleMemory
    And we measure benchmark metrics ops/s, RAM used, and CPU used for StashOutsideModuleMemory

  Scenario: FlowLevelSuspensionOnly
    Given Agent has Flow A waiting for proof and Flow B ready in FlowLevelSuspensionOnly
    When RuntimeScheduler executes cycles in FlowLevelSuspensionOnly
    Then Flow B transitions to running in FlowLevelSuspensionOnly
    And Flow A remains in waiting_for_proof in FlowLevelSuspensionOnly
    And AgentState remains active in FlowLevelSuspensionOnly
    And scheduler processes non-blocked streams without delay in FlowLevelSuspensionOnly
    And thread isolation preserves state across flows in FlowLevelSuspensionOnly
    And a load test of 500000 ops with 256KBs is executed for FlowLevelSuspensionOnly
    And we measure benchmark metrics ops/s, RAM used, and CPU used for FlowLevelSuspensionOnly

  Scenario: MediaChunkMemoryLimit
    Given Module "MediaBuffer" with @module_kind(media_module) in MediaChunkMemoryLimit
    And explicit_policy(10MB_limit) in MediaChunkMemoryLimit
    When processing 100MB video file in MediaChunkMemoryLimit
    Then memory usage stays constant via chunk processing in MediaChunkMemoryLimit
    And EventHistory contains RedactedPayload in MediaChunkMemoryLimit
    And hash_chain(chunks) is valid in MediaChunkMemoryLimit
    And video stream is successfully chunked and hashed in MediaChunkMemoryLimit
    And redacted log prevents data leakage in MediaChunkMemoryLimit
    And a load test of 100MB is executed for MediaChunkMemoryLimit
    And we measure benchmark metrics ops/s, RAM used, and CPU used for MediaChunkMemoryLimit
