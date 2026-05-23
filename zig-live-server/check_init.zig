const std = @import("std");
pub fn main() !void {
    const process = std.process;
    if (@hasDecl(process, "Init")) {
        std.debug.print("std.process.Init exists\n", .{});
    } else {
        std.debug.print("std.process.Init DOES NOT exist\n", .{});
    }
}
