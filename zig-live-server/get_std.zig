const std = @import("std");
pub fn main() void {
    std.debug.print("std path: {s}\n", .{@import("builtin").std_root_path});
}
