const std = @import("std");
const net = std.Io.net;
const Io = std.Io;
const Dir = Io.Dir;
const File = Io.File;

const PORT = 8081;
const ADDR = "127.0.0.1";

var reload_count = std.atomic.Value(u32).init(0);

pub fn main(init: std.process.Init) !void {
    const io = init.io;
    const allocator = std.heap.page_allocator;

    const address = try net.IpAddress.parse(ADDR, PORT);
    var server = try address.listen(io, .{ .reuse_address = true });
    defer server.deinit(io);

    std.debug.print("\x1b[32m[SERVER]\x1b[0m Listening on http://{s}:{d}\n", .{ ADDR, PORT });

    // In 0.17.0-dev, we can use a simpler loop or concurrent tasks if supported.
    // For now, let's keep it simple and handle the watcher in a manual way if needed,
    // but the objective is mainly the Io modernization.
    
    // Watcher thread (simplified for dev version)
    _ = try std.Thread.spawn(.{}, watcherTask, .{io});

    while (true) {
        var stream = try server.accept(io);
        defer stream.close(io);

        var buffer: [4096]u8 = undefined;
        var read_data = [_][]u8{&buffer};
        const n = stream.read(io, &read_data) catch continue;
        if (n == 0) continue;

        const request = buffer[0..n];
        try handleRequest(io, stream, request, allocator);
    }
}

fn watcherTask(io: Io) void {
    const cwd = Dir.cwd();
    var last_mod: i96 = 0;

    while (true) {
        if (cwd.statFile(io, "index.html", .{})) |stat| {
            const current_mtime = stat.mtime.nanoseconds;
            if (last_mod != 0 and current_mtime > last_mod) {
                _ = reload_count.fetchAdd(1, .monotonic);
                std.debug.print("\x1b[33m[WATCHER]\x1b[0m Change detected!\n", .{});
            }
            last_mod = current_mtime;
        } else |_| {}
        io.sleep(std.Io.Duration.fromMilliseconds(500), .awake) catch {};
    }
}

fn handleRequest(io: Io, stream: net.Stream, request: []const u8, allocator: std.mem.Allocator) !void {
    var path: []const u8 = "/";
    if (std.mem.indexOf(u8, request, "GET ")) |start| {
        const after_get = request[start + 4 ..];
        if (std.mem.indexOf(u8, after_get, " ")) |end| {
            path = after_get[0..end];
        }
    }

    var writer_buf: [4096]u8 = undefined;
    var w = stream.writer(io, &writer_buf);

    if (std.mem.eql(u8, path, "/reload-check")) {
        var count_buf: [32]u8 = undefined;
        const count_str = try std.fmt.bufPrint(&count_buf, "{d}", .{reload_count.load(.monotonic)});
        try w.interface.writeAll("HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\n\r\n");
        try w.interface.writeAll(count_str);
        return;
    }

    const file_path = if (std.mem.eql(u8, path, "/")) "index.html" else if (path[0] == '/') path[1..] else path;

    const cwd = Dir.cwd();
    var file = cwd.openFile(io, file_path, .{}) catch {
        try w.interface.writeAll("HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\n\r\nNot Found");
        return;
    };
    defer file.close(io);

    const stat = try file.stat(io);
    const content = try allocator.alloc(u8, stat.size);
    defer allocator.free(content);
    _ = try file.readPositionalAll(io, content, 0);

    var script_buf: [256]u8 = undefined;
    const script = try std.fmt.bufPrint(&script_buf, "<script>var c = {d}; setInterval(() => {{ fetch('/reload-check').then(r => r.text()).then(t => {{ if(parseInt(t) > c) location.reload(); }}); }}, 1000);</script>", .{reload_count.load(.monotonic)});

    try w.interface.writeAll("HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n");
    try w.interface.writeAll(content);
    try w.interface.writeAll(script);
}