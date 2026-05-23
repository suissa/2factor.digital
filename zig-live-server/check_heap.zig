const std = @import("std");
pub fn main() void {
    const heap = std.heap;
    comptime {
        for (std.meta.declarations(heap)) |decl| {
            @compileLog(decl.name);
        }
    }
}
