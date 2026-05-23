# 🦎 Linus Salamander Vault

[![Project Status: Active](https://img.shields.io/badge/Project%20Status-Active-brightgreen.svg)]()
[![Architecture: OlorumQualum](https://img.shields.io/badge/Architecture-OlorumQualum-blue.svg)]()
[![Security: Post--Quantum](https://img.shields.io/badge/Security-Post--Quantum-blueviolet.svg)]()

**Linus Salamander Vault** é uma implementação de referência de um sistema de custódia de segredos e processamento de alta performance, construído sobre a arquitetura **OlorumQualum**. O sistema é projetado para ser antifrágil, resiliente a ataques quânticos e capaz de operar em ambientes de confiança zero (Zero Trust).

## 🛡️ Invariantes de Segurança (Hardcore)

O sistema implementa três níveis de blindagem profunda:

1.  **Kyber (ML-KEM) Post-Quantum Resilience**: Fim do "Store-and-Forward Capture". O aperto de mão das sessões de rede utiliza Kyber para garantir que o tráfego interceptado hoje não possa ser decriptado no futuro por computadores quânticos.
2.  **eBPF Kernel Bypass (XDP)**: Interceptação de pacotes diretamente na placa de rede via **Express Data Path (XDP)**. Injeção direta no **`PrimordialSoup`** (User Space Zig), reduzindo latência de microsegundos para nanosegundos.
3.  **Hardware-Enclave Isolation (SGX/TrustZone)**: As chaves privadas do `Noise Protocol` nunca tocam a RAM acessível ao OS. O módulo Rust assina pacotes dentro de um enclave isolado.

## 🏗️ Arquitetura OlorumQualum

A arquitetura baseia-se na segregação estrita de estados e memória:

*   **Vault (Secret Module)**: Único detentor de segredos brutos. Retorna apenas `ProofRef`.
*   **PrimordialSoup (UMEM)**: Buffer circular de alta performance para ingestão de dados via XDP.
*   **PendingProofGate**: Desacopla mensagens pendentes da memória linear do módulo (1MB), armazenando-as no EventBus/RuntimeScheduler.
*   **Agent vs Flow State**: O Agente permanece ativo enquanto fluxos individuais podem ser suspensos aguardando provas criptográficas.

## 🚀 Como Executar

### Pré-requisitos
*   **Zig 0.17.0+ (dev)**
*   **Rust (para os Enclaves)**
*   **Node.js / Bun (para a camada de orquestração)**

### Instalação
```bash
npm install
```

### Validação e Testes
O projeto utiliza uma suite de testes de caos e arquitetura para garantir que as invariantes nunca sejam violadas.

```bash
# Executar todos os testes
npm run test:all

# Executar testes de arquitetura (OlorumQualum)
npm run test:arch

# Executar testes de caos (Linus Salamander)
npm run test:chaos
```

## 📂 Estrutura do Projeto

*   `src/core/`: Núcleo do sistema (Vault, EventBus, FastBuffer).
*   `src/modules/`: Módulos de negócio e processamento de mídia.
*   `src/main_test.zig`: Testes de invariantes arquiteturais.
*   `src/chaos_test.zig`: Testes de estresse, jitter e recuperação de pânico.
*   `docs/`: Especificações técnicas e diagramas.

## 🦎 Por que "Linus Salamander"?

Assim como uma salamandra que solta a cauda para sobreviver a um predador e depois a regenera, o **Linus Salamander Vault** é capaz de detectar "mutilações" (panics) em seus enclaves, isolar o dano, e regenerar o contexto de segurança sem comprometer as chaves mestras ou interromper a operação global do agente.

---
Desenvolvido por **PureCore / 2factor.digital**
