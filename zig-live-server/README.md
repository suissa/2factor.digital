# Zig Live Server

A high-performance, resilient, and antifragile web server built with Zig 0.17.0-dev. Designed for extreme stability and real-time asset synchronization.

## Purpose

The **Zig Live Server** was developed to provide a lightweight yet incredibly robust serving layer for static assets. It features a built-in "hot-reload" mechanism that monitors file changes and automatically triggers client-side refreshes, making it ideal for rapid development and high-availability environments.

## Technologies

- **Zig 0.17.0-dev**: Utilizing the latest `std.Io` vtable for asynchronous, non-blocking I/O.
- **Go**: Used for the comprehensive test suite (Resilience and Security).
- **Modern CSS**: (Optional) Compatible with TailwindCSS and Animate.css for stunning frontends.

## Features

- **Extreme Performance**: Leverages Zig's manual memory management and zero-overhead abstractions.
- **Live Reloading**: Integrated file watcher that tracks `index.html` changes.
- **Antifragile Design**: Validated against entropy-driven chaos and network stress.
- **Security-First**: Built-in mitigations for common HTTP attacks.

## Architecture

The server operates on a dual-thread model:
1. **Request Handler**: An asynchronous event loop that accepts connections and serves static files using `readPositionalAll` for efficient I/O.
2. **Watcher Task**: A background thread that polls for file mutations and increments a monotonic reload counter.

### Workflow:
- Server binds to `0.0.0.0:8080`.
- Clients receive a small script injected into HTML that polls `/reload-check`.
- When `watcherTask` detects a change, the reload counter increments.
- Clients detect the increment and perform `location.reload()`.

## Security

The server is hardened against:
- **Slow Loris Attacks**: Connection timeouts and resource management prevent thread exhaustion.
- **Oversized Payloads**: Strict buffer limits (4KB) on incoming request headers.
- **Connection Exhaustion**: Efficient recycling of sockets via the `Io` interface.
- **Resource Leaks**: Every connection and file handle is explicitly managed with `defer`.

## How to Use

### Prerequisites
- Zig 0.17.0-dev (or compatible)
- Go 1.21+ (for testing)

### Running the Server
```bash
zig run zig-server.zig
```

### Running Tests
The project includes a rigorous test suite ported from the UbiQ architecture:

```bash
# Performance Load Test
go test -v -run TestZigServer_LoadTest

# Entropy/Chaos Test
go test -v -run TestZigServer_AntifragileEntropyTest

# Security/Exploit Test
go test -v -run TestZigServer_SecurityExploits
```

## Resilience Validation

The `antifragile_entropy_test.go` suite performs:
1. **Stress Loading**: High concurrency request flooding.
2. **File Mutation Chaos**: Rapidly modifying `index.html` to verify the watcher's stability.
3. **Availability Checks**: Ensuring 100% uptime even under heavy load.

---
Built with ⚡ by Antigravity for the @purecore ecosystem.
