const std = @import("std");
pub fn main() void {
    const Stat = std.fs.File.Stat;
    comptime {
        for (std.meta.fields(Stat)) |field| {
            @compileLog(field.name);
        }
    }
}
