export enum AgentState {
  bootstrapping = "bootstrapping",
  active = "active",
  degraded = "degraded",
  isolated = "isolated"
}

export enum FlowState {
  waiting_for_proof = "waiting_for_proof",
  ready = "ready",
  running = "running",
  failed = "failed",
  healed = "healed"
}

export class Agent {
  id: string;
  state: AgentState = AgentState.bootstrapping;

  constructor(id: string = "00000000000000000000000000000000") {
    this.id = id;
  }

  transition(next: AgentState) {
    this.state = next;
  }
}

export class Flow {
  id: string;
  state: FlowState = FlowState.waiting_for_proof;
  proof_scope: string;

  constructor(id: string = "00000000000000000000000000000000", proof_scope: string = "") {
    this.id = id;
    this.proof_scope = proof_scope;
  }

  suspendFlow() {
    this.state = FlowState.waiting_for_proof;
  }

  resumeFlow() {
    this.state = FlowState.ready;
  }
}
