# OlorumQualum Architectural Specification

## 1. The Vault (Secret Module)
The Vault is a specialized `runtime/security service`. It is isolated from business logic.
- **Input**: Semantic Hash of Intent.
- **Output**: `ProofRef` (proof_id, public_key_id, dpop_token_ref).
- **Invariant**: Raw private keys never leave the Vault.

## 2. Stash Actor & PrimordialSoup
Resilience against pending proofs is handled outside the module's linear memory.
- **PrimordialSoup (UMEM)**: Buffer de memória central onde o tráfego é injetado via XDP.
- **Stash Location**: EventBus / RuntimeScheduler.
- **Capacity**: 1MB module heap is preserved for execution, not buffering.
- **Gate Logic**: `PendingProofGate` holds messages until `Vault.proof.ready`.

## 3. State Modeling
States are split to allow granular agent operation while individual flows are suspended.
- **AgentState**: `bootstrapping`, `active`, `degraded`, `isolated`.
- **FlowState**: `waiting_for_proof`, `ready`, `running`, `failed`, `healed`.

## 4. Media Processing (MediaModule)
Large data handling is restricted to modules with `@module_kind(media_module)`.
- **Memory**: Exceeding 1MB requires an explicit policy.
- **Lineage**: Mandatory chunking and hash chaining.
- **History**: Payloads MUST be redacted in event logs.

## 5. Performance Targets (Benchmarks)
All listed performance metrics are `benchmark targets` and must be validated via automated CI benchmarks before being cited as final.

## 6. Expected Runtime Errors
- `ERROR_PRIVATE_KEY_EXPOSURE`: Business module attempted to store a secret.
- `ERROR_STASH_MEMORY_LEAK`: Stash logic used module heap instead of Bus memory.
- `ERROR_UNGAATED_MESSAGE`: Message released without matching proof_scope.
- `ERROR_NON_REDACTED_HISTORY`: Raw data found in event history.
- `ERROR_ENCLAVE_PANIC`: Mutilação do Enclave detectada.
- `ERROR_POISONED_PACKET`: Ponteiro de memória malicioso detectado na fronteira FFI.

## 7. Hardcore Security Invariants (Linus Salamander)
O sistema implementa três níveis de blindagem profunda:

1. **Kyber (ML-KEM) Post-Quantum Resilience**: 
   - Fim do "Store-and-Forward Capture". O aperto de mão das sessões de rede do NATS no cluster utiliza Kyber para garantir que o tráfego capturado hoje não possa ser decriptado no futuro por computadores quânticos.
2. **eBPF Kernel Bypass (XDP)**: 
   - Interceptação de pacotes diretamente na placa de rede via Express Data Path (XDP).
   - Injeção direta no `PrimordialSoup` do User Space (Zig), reduzindo latência de microsegundos para nanosegundos ao desviar do stack do Kernel.
3. **Hardware-Enclave Isolation (SGX/TrustZone)**: 
   - As chaves do `Noise Protocol` nunca tocam a RAM acessível ao OS. 
   - O módulo Rust assina os pacotes dentro do enclave. Nem usuários `root` comprometidos conseguem ler o estado das chaves.
