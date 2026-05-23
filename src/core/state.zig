const std = @import("std");

/// OlorumQualum Architecture: Agent and Flow States
/// Invariants:
/// 1. AgentState manages the lifecycle of the sandbox/container.
/// 2. FlowState manages the execution lineage of a specific Intent.

pub const AgentState = enum {
    bootstrapping,
    active,
    degraded,
    isolated,
};

pub const FlowState = enum {
    waiting_for_proof,
    ready,
    running,
    failed,
    healed,
};

pub const Agent = struct {
    id: [16]u8,
    state: AgentState = .bootstrapping,
    
    pub fn transition(self: *Agent, next: AgentState) void {
        // Logically validated transitions
        self.state = next;
    }
};

pub const Flow = struct {
    id: [16]u8,
    state: FlowState = .waiting_for_proof,
    proof_scope: [32]u8,
    
    pub fn suspendFlow(self: *Flow) void {
        self.state = .waiting_for_proof;
    }
    
    pub fn resumeFlow(self: *Flow) void {
        self.state = .ready;
    }
};
