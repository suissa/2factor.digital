const std = @import("std");
pub fn main() void {
    const root = std;
    comptime {
        for (std.meta.declarations(root)) |decl| {
            @compileLog(decl.name);
        }
    }
}
