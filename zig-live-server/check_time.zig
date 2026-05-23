const std = @import("std");
pub fn main() void {
    const time = std.time;
    comptime {
        for (std.meta.declarations(time)) |decl| {
            @compileLog(decl.name);
        }
    }
}
