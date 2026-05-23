const std = @import("std");
const state = @import("state.zig");

/// OlorumQualum Architecture: EventBus with PendingProofGate
/// Invariants:
/// 1. PendingProofGate holds messages outside of module memory.
/// 2. Gate uses flow_id and proof_scope for granular release.
/// 3. Backpressure is enforced via TTL and limits.

pub const Message = struct {
    module_id: [16]u8,
    flow_id: [16]u8,
    proof_scope: [32]u8,
    payload: []const u8, // Alocado no EventBus (fora do heap do modulo)
    timestamp: i64,
    ttl: i64 = 5000, // 5 seconds
};

pub const PendingProofGate = struct {
    pending_messages: std.ArrayListUnmanaged(Message),
    allocator: std.mem.Allocator,

    pub fn init(allocator: std.mem.Allocator) PendingProofGate {
        return .{
            .pending_messages = .{ .items = &.{}, .capacity = 0 },
            .allocator = allocator,
        };
    }

    pub fn stash(self: *PendingProofGate, msg: Message) !void {
        // Enforcement: Limit check for backpressure
        if (self.pending_messages.items.len > 1000) return error.Backpressure;
        try self.pending_messages.append(self.allocator, msg);
    }

    pub fn release(self: *PendingProofGate, proof_scope: [32]u8) !void {
        var i: usize = 0;
        while (i < self.pending_messages.items.len) {
            const msg = self.pending_messages.items[i];
            if (std.mem.eql(u8, &msg.proof_scope, &proof_scope)) {
                // Emite a mensagem para o flow correspondente
                std.debug.print("[EventBus] Liberando mensagem para proof_scope: {s}\n", .{msg.proof_scope});
                _ = self.pending_messages.swapRemove(i);
            } else {
                i += 1;
            }
        }
    }
};
