
# Prompt de Implementação: Ecossistema Linus Salamander

**Objetivo:** Implementar um sistema de orquestração de agentes focado em "Segurança Hardcore" e "Privacidade Semântica", garantindo que a utilidade dos dados (busca e inferência) nunca comprometa a custódia criptográfica do usuário.

---

## 1. Camada de Memória Seletiva Segura (Privacidade & LLM)

**Conceito:** O dado plano (plaintext) nunca deve residir em armazenamento persistente.

* **Fluxo de Ingestão:** Receber mensagens via WhatsApp (transporte Signal/Double Ratchet).
* **Criptografia At-Rest:** Envelopar o texto da mensagem usando o protocolo Signal, onde a chave reside apenas na instância/aparelho do usuário.
* **Inferência Efêmera:**
* Descriptografar o texto **apenas** dentro de um **Hardware Enclave (SGX/TrustZone)**.
* Extrair metadados: Embeddings de Assunto (Vetor), Entidades (Atores) e Ações (Semântica).
* **Destruição Atômica:** Apagar o texto plano da RAM volátil imediatamente após a extração.


* **Indexação Blindada:** Salvar apenas os Vetores e o Grafo de Relações no Banco de Dados. A busca por similaridade retorna IDs de fragmentos, não conteúdo.

---

## 2. Camada de Identidade Semântica (Geração de Chaves)

**Conceito:** A identidade de um Agente é derivada de sua função, não de um segredo estático.

* **Derivação de Chave de Agente:** Implementar uma função `generateAgentKey(name, capabilities, plane, semantic_types)`.
* **IKM (Input Key Material):** Uma string canônica normalizada com esses 4 pilares.
* **Salt:** Usar a **Hardware Root Key** do TPM 2.0/SGX para garantir vinculação física (Binding).
* **Protocolo:** Utilizar **HKDF (SHA-256)** para expandir a semente em chaves simétricas para o Agente.


* **Invariante:** Qualquer mudança nas `capabilities` ou `semantic_types` deve invalidar a chave anterior, colapsando o acesso a arestas antigas (Isolamento de Versão).

---

## 3. Camada de Comunicação eBPF + mTLS Kyber

**Conceito:** Defesa em profundidade no nível da placa de rede para tráfego pós-quântico.

* **Handshake PQC:** Implementar **Kyber (ML-KEM)** no início das sessões gRPC para resistência quântica.
* **mTLS Linear:** Cada conexão deve exigir certificados mútuos rotacionados por Intent.
* **Early-Drop via XDP:**
* Carregar um programa **eBPF** no hook `XDP_DRV`.
* Validar um **Hash de Identidade Tripartite** (PubKey do Agente + MAC Address do Hardware + IP) no cabeçalho do pacote.
* Se o Hash não constar no Map (populado pelo Enclave), o pacote é descartado via `XDP_DROP` sem gastar CPU do usuário.



---

## 4. Camada de Sessão: DPoP Linear Autodestroy

**Conceito:** O token de acesso prova a posse e morre após o uso (One-Time Token).

* **Geração:** O Agente emissor assina o payload usando uma chave derivada de um **Double Ratchet** interno.
* **Validação:** O `SecuritySystemAgent` no receptor verifica a linearidade da sequência.
* **Consumo:** Assim que o `GatewayAgent` processa o pacote, o ID do token é marcado como "queimado" em um Bloom Filter atômico no Enclave. Tentativas de replay morrem no ato.

---

## 5. Camada de Recuperação e Liveness

**Conceito:** A biometria humana é a "Chave de Emergência".

* **Silent Passkey Challenge:** Implementar re-autenticação via TPM 2.0 (Windows Hello/Linux FAPI) usando `userVerification: "discouraged"` para validar hardware sem atrito.
* **Passkey-to-Liveness Pipeline:**
* Para operações críticas, exigir a assinatura da **Passkey** primeiro.
* Somente após a prova de posse do hardware, abrir o canal da câmera para validação de **Liveness** (Prova de Vida).
* O vídeo do liveness deve ser assinado pelo token DPoP daquela sessão específica para evitar injeção de Deepfakes.



---

### Requisitos Técnicos de Implementação:

1. **Linguagens:** Zig (Baixo nível, Gerenciamento do `PrimordialSoup`), Rust (Lógica de Enclave e Criptografia).
2. **Transporte:** gRPC sobre canal AF_XDP.
3. **Segurança:** Zero Trust por design, NADA de senhas, NADA de persistência de texto plano.

**Ação Final:** Desenvolver o esqueleto do `vault.zig` e o `enclave/lib.rs` seguindo estas diretrizes, priorizando o throughput de 12k ops/s com latência < 1ms.