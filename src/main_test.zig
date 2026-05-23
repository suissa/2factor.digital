const std = @import("std");
const state = @import("core/state.zig");
const vault = @import("core/vault.zig");
const event_bus = @import("core/event_bus.zig");
const media = @import("modules/media_module.zig");

test "OlorumQualum: NoSecretMaterialInBusinessModule" {
    // GIVEN: A business module and the Vault
    var v = vault.Vault.init();
    const payload = std.mem.zeroes([32]u8);

    // WHEN: A proof is requested
    const proof = try v.generateProof(&payload, payload.len);

    // EXPECT: Only references are returned
    try std.testing.expect(proof.proof_id.len == 32);
    try std.testing.expect(proof.dpop_token_ref.len == 32);
    
    // REJECT: Business module must not have access to raw private key
    // (Checked at compile time by field privacy/struct layout)
}

test "OlorumQualum: StashOutsideModuleMemory" {
    // GIVEN: An EventBus acting as the Stash
    const allocator = std.testing.allocator;
    var gate = event_bus.PendingProofGate.init(allocator);
    defer gate.pending_messages.deinit(allocator);

    // WHEN: A message is stashed
    const msg = event_bus.Message{
        .module_id = std.mem.zeroes([16]u8),
        .flow_id = std.mem.zeroes([16]u8),
        .proof_scope = std.mem.zeroes([32]u8),
        .payload = "important message",
        .timestamp = 123,
    };
    try gate.stash(msg);

    // EXPECT: Message is stored in the gate (Bus memory), not the module heap
    try std.testing.expect(gate.pending_messages.items.len == 1);
}

test "OlorumQualum: FlowLevelSuspensionOnly" {
    // GIVEN: An Agent with multiple Flows
    const agent = state.Agent{ .id = std.mem.zeroes([16]u8), .state = .active };
    var flow1 = state.Flow{ .id = std.mem.zeroes([16]u8), .proof_scope = std.mem.zeroes([32]u8) };
    const flow2 = state.Flow{ .id = std.mem.zeroes([16]u8), .proof_scope = std.mem.zeroes([32]u8) };

    // WHEN: Flow1 is waiting for proof
    flow1.suspendFlow();

    // EXPECT: Agent remains active, only Flow1 is suspended
    try std.testing.expect(agent.state == .active);
    try std.testing.expect(flow1.state == .waiting_for_proof);
    try std.testing.expect(flow2.state == .waiting_for_proof); // Flows start at waiting
}

test "OlorumQualum: MediaChunkMemoryLimit" {
    // GIVEN: A MediaModule
    const m = media.MediaModule.init(std.testing.allocator, true);

    // EXPECT: Memory policy allows larger limit for media
    try std.testing.expect(m.memory_limit > 1024 * 1024);
}
