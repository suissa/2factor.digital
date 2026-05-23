Feature: OlorumQualum Architectural Invariants

  Scenario: NoSecretMaterialInBusinessModule
    Given a SecretModule "Vault" is active
    And a BusinessModule "Orders" is running
    When "Orders" requests a PQC signature for payload "TX_001"
    Then "Vault" returns only "proof_id" and "dpop_token_ref"
    And "Orders" attempts to store "private_key" or "raw_signature" is rejected
    And semantic_hash(proof_id) exists in history

  Scenario: StashOutsideModuleMemory
    Given Agent memory limit is 1MB
    When 10MB of messages arrive while waiting for Proof
    Then StashActor stores messages in EventBus
    And Module memory does not increase above 1.1MB
    And messages are rejected if TTL > 5000ms via backpressure

  Scenario: FlowLevelSuspensionOnly
    Given Agent has Flow A waiting for proof and Flow B ready
    When RuntimeScheduler executes cycles
    Then Flow B transitions to "running"
    And Flow A remains in "waiting_for_proof"
    And AgentState remains "active"

  Scenario: MediaChunkMemoryLimit
    Given Module "MediaBuffer" with @module_kind(media_module)
    And explicit_policy(10MB_limit)
    When processing 100MB video file
    Then memory usage stays constant via chunk processing
    And EventHistory contains RedactedPayload
    And hash_chain(chunks) is valid
