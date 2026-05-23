const std = @import("std");
pub fn main() void {
    const process = std.process;
    inline for (std.meta.declarations(process)) |decl| {
        std.debug.print("{s}\n", .{decl.name});
    }
}
