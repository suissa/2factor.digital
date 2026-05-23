# Zero Trust Intent Choreography Actor Model (ZTICAM)

O **ZTICAM** é uma evolução radical da segurança em sistemas distribuídos, fundindo o **Double Ratchet** (criptografia de mensagens de ponta-a-ponta) com o **Actor Model** (computação baseada em agentes isolados) e o **Graflow** (coreografia de fluxos baseada em grafos).

## 1. Visão Geral: Criptografia de Fluxo Coreografada

Diferente de sistemas Zero Trust tradicionais que dependem de perímetros ou tokens estáticos, o ZTICAM trata cada transição de estado (aresta do grafo) como um evento criptográfico único e efêmero.

### O Pulo do Gato: Arestas Criptográficas (Edge-Based Crypto)
Em vez de uma chave global por "Intent" ou chaves estáticas entre agentes, a segurança é baseada na **Aresta do Graflow**:
1.  **Isolamento de Aresta**: A chave de criptografia é derivada de `(Intent_ID + Edge_ID + Ratchet_State)`.
2.  **Visibilidade Seletiva**: Somente o Agente que emite e o(s) Agente(s) que escutam aquela aresta específica possuem a chave derivada.
3.  **Rotação por Evento**: A cada pulsação do sistema, a "catraca" (Ratchet) gira, invalidando a chave anterior imediatamente após o consumo (Autodestroy).

---

## 2. Modelagem de Intents (Graflow)

Neste modelo, cada ação do usuário é uma **Intent** que percorre uma cadeia de agentes especializados.

### Fluxo Padrão de Agentes
Todos os Intents seguem a hierarquia de isolamento:
`UIAgent -> SecurityProxyAgent -> GatewayAgent -> ServiceAgent -> DataAgent`

#### CreateUserIntent.graflow
```graflow
/**
 * Intent: Criação de Novo Usuário
 * Garante que a identidade seja selada desde a UI até o Data Vault.
 */
CreateUserIntent -> UIAgent -> SecurityProxyAgent -> GatewayAgent -> ServiceAgent -> DataAgent
```

#### AuthorizeUserIntent.graflow
```graflow
/**
 * Intent: Autorização/MFA
 * Discala desafios de hardware (Passkey/TPM) e valida a identidade tripartite.
 */
AuthorizeUserIntent -> UIAgent -> SecurityProxyAgent -> GatewayAgent(Challenge) -> [ PasskeyAgent, ServiceAgent ] -> DataAgent
```

---

## 3. Mecanismos de Segurança de Alta Performance

Para sustentar **12.4k ops/s** sem gargalos de rede ou sincronia, utilizamos:

### A. Ratchet Hashing Progressivo
Os agentes não consultam um servidor central de chaves. Eles calculam a próxima chave localmente baseada no `Sequence_Number` do evento.
*   **Janela de Estados**: O Enclave mantém uma pequena janela de estados (`REPLAY_BITMAP`) para aceitar pacotes levemente fora de ordem em redes de alta performance, sem comprometer a proteção contra replay.

### B. O Ciclo de Vida "Linus Salamander" (Descriptografia -> Re-criptografia)
O dado **nunca** existe em texto plano fora de um Enclave Seguro (SGX/TPM):
1.  **Entrada**: O Agente recebe o payload criptografado para a `Aresta_N`.
2.  **Processamento**: O payload entra no Enclave Rust, é descriptografado, processado atomicamente e **imediatamente re-criptografado** com a chave da `Aresta_N+1`.
3.  **Saída**: O payload re-criptografado é despachado para o próximo Ator.

### C. Identidade Tripartite (PubKey + MAC + IP)
A identidade do Agente é ancorada no hardware. Se o IP mudar (ex: troca de 5G para Wi-Fi), o `SecurityProxyAgent` detecta a quebra do hash tripartite e dispara um desafio silencioso de **Passkey**. Se validado, o mapa eBPF é atualizado para a nova topologia.

---

## 4. Graflow DSL Syntax Reference

O Graflow é a linguagem que descreve esses grafos de confiança.

### Basic Syntax

#### Nodes
A node is represented by an alphanumeric identifier.
```graflow
Home
```

#### Connections (Arrows)
Use `->` to create a unidirectional connection between two nodes.
```graflow
Source -> Destination
```

#### Metadata
Nodes can carry additional information in parentheses.
```graflow
TempSensor(45C) -> Gateway -> Alert(Critical)
```

### Groups (Broadcast and Join)
Use brackets `[]` to group nodes.

**Broadcast (One to Many):**
```graflow
LoadBalancer -> [ ServerA, ServerB, ServerC ]
```

**Join (Many to One):**
```graflow
[ SensorA, SensorB ] -> CentralProcessor
```

---

## 5. Implementação Técnica (Linus Salamander)

- **Linguagem**: Zig (Memory Management) + Rust (Enclave Logic).
- **Network**: eBPF/XDP para bypass de kernel e validação de hash em nível de driver.
- **Enclave**: Intel SGX para selagem de chaves de hardware (Root Sealing Key).
- **Autodestroy**: Bitmap atômico para prevenir replays em intervalos de microsegundos.

---
*Este documento define o contrato de confiança para todos os Agentes do ecossistema 2Factor.Digital.*
