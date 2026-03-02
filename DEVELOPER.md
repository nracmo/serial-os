# Serial OS - Developer Guide

This document explains the technical architecture and core systems of Serial OS.

## 🏗 System Architecture

Serial OS is built using **Tauri 2.0** as the bridge between a **React 19** frontend and a **Rust** backend. It operates as a single-window application running on top of an X11 server with the Matchbox Window Manager.

### 1. The PTY Backend (`src-tauri/src/lib.rs`)
Serial OS manages multiple terminal sessions using the `portable-pty` crate. 

*   **Session Management**: Each terminal tile in the UI corresponds to a unique session ID in a `DashMap` on the Rust side.
*   **Asynchronous I/O**: When a PTY is spawned, a background thread is created to read the stdout of the shell and emit it as a Tauri event (`pty-data-{id}`).
*   **Input Routing**: The frontend sends keystrokes via the `write_to_pty` command, which routes the data to the appropriate master writer.
*   **CWD Synchronization**: The File Matrix pane syncs with the CLI by reading the `/proc/[PID]/cwd` symlink of the shell process associated with the active tile.

### 2. Recursive Blender-Style UI (`src/App.tsx`)
The core of the interface is a recursive React component system that manages a binary tree of "Areas".

*   **The Tree Structure**: The workspace is defined by an `AreaNode` object.
    *   `leaf`: A terminal node containing a specific tool (Terminal, Stats, etc.).
    *   `split`: A branch node that divides its space into two children (`first` and `second`) either horizontally or vertically.
*   **The Split Logic**: When a user clicks "Split", the target `leaf` is converted into a `split` node, and its original content is moved into the new `first` child, while a duplicate is created in the `second` child.
*   **Resizing**: Resizing is handled by calculating the mouse delta relative to the parent container's dimensions and updating the `splitPercentage` of the parent `split` node.

### 3. Header-Stripping Proxy (`proxy://`)
To bypass `X-Frame-Options: SAMEORIGIN` and `CSP` restrictions, Serial OS implements a custom URI scheme.

*   **Interception**: The Rust backend registers a protocol handler for `proxy://`.
*   **Header Modification**: It uses `reqwest` to fetch the target URL, then iterates through the response headers and explicitly removes security headers (`x-frame-options`, `content-security-policy`) before passing the body back to the frontend's `<iframe>`.
*   **User Agent Spoofing**: The proxy sets a standard Linux Firefox User-Agent to ensure compatibility with modern web apps.

### 4. Hacker Vault (Persistence)
The Vault uses a simple but effective JSON-based storage system.

*   **Location**: Data is persisted at `~/.serial_os/vault.json`.
*   **State Sharing**: The Rust backend manages the file I/O, while the frontend components (Node Map and Database Pane) use polling and Tauri commands to keep the UI in sync with the file system.

---

## 🛠 Extension Points

### Adding a New Pane Type
1.  Add the type to the `PaneType` union in `App.tsx`.
2.  Create your component in `src/components/`.
3.  Add the component to the switch-case in the `WorkspaceArea` render function.
4.  Add the option to the `<select>` menu in the tile header.

### Adding New Hacking Commands
1.  Define a new `#[tauri::command]` in `lib.rs`.
2.  Register the command in the `generate_handler!` macro.
3.  Invoke the command from the React frontend using `invoke('your_command_name', { args })`.

---

## 🧪 Development Workflow

To run Serial OS in development mode with hot-reloading:

```bash
cd interface
npm run tauri dev
```

To debug the Rust backend, use standard `println!` or `dbg!` macros; output will appear in the terminal where you started the dev process.
