const std = @import("std");

pub const AgentPacket = struct {
    payload_ptr: [*]u8,
    len: usize,
    arrival_ts: u64,
    jitter: u64 = 0,
};

pub const PrimordialSoup = struct {
    buffer: []u8,
    allocator: std.mem.Allocator,
    last_pulse: u64 = 0,

    pub fn init(allocator: std.mem.Allocator, size: usize) !PrimordialSoup {
        const buf = try allocator.alloc(u8, size);
        return PrimordialSoup{
            .buffer = buf,
            .allocator = allocator,
        };
    }

    pub fn deinit(self: *PrimordialSoup) void {
        self.allocator.free(self.buffer);
    }

    pub fn ingestPacket(self: *PrimordialSoup, payload: []const u8) !AgentPacket {
        const now = self.last_pulse + 1; // Pulso normal
        return self.ingestWithCustomTime(payload, now);
    }

    pub fn ingestWithCustomTime(self: *PrimordialSoup, payload: []const u8, now: u64) !AgentPacket {
        const current_jitter = if (self.last_pulse == 0) 0 else now - self.last_pulse;
        
        if (self.last_pulse != 0 and current_jitter > 2) {
            std.debug.print("[SALAMANDER] Jitter Malicioso Detectado! Jitter: {d}\n", .{current_jitter});
            return error.InconsistentPulse;
        }

        self.last_pulse = now;
        @memcpy(self.buffer[0..payload.len], payload);

        return AgentPacket{
            .payload_ptr = self.buffer.ptr,
            .len = payload.len,
            .arrival_ts = now,
            .jitter = current_jitter,
        };
    }
};
