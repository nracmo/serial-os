# Serial OS - Project Documentation

## Project Overview
Serial OS is a custom, Debian-based (Kali) operating system featuring a high-contrast, sci-fi CLI interface built with Tauri and React. It is optimized for both desktop and touch environments, providing a unified command center for penetration testing and system management.

## Current Progress

### Phase 1: The Interface (`os/interface`)
- **Branding:** Rebranded as **Serial OS** with a modern, futuristic aesthetic.
- **Core:** Tauri 2.0 with React 19 + TypeScript and Rust backend.
- **Terminal System:**
  - Multi-tab support for concurrent Bash sessions.
  - **Mini Shell:** A secondary, dedicated terminal in the left sidebar for quick commands or monitoring.
  - **Auto-Fit:** Real-time terminal resizing via `ResizeObserver` to perfectly fill available space.
- **Dynamic Theme Engine:**
  - **Matrix:** Neon Green / Black (Default)
  - **Amber:** Light Orange / Black
  - **Cyber:** Light Blue / Black
  - **Mono Light:** Pure White / Black
  - **Mono Dark:** Black / Pure White
- **Touch & Accessibility:**
  - Full QWERTY on-screen keyboard with Flexbox layout and wide-key support (Space, Enter, etc.).
  - **Smart Resizing:** The terminal automatically shrinks to accommodate the keyboard when toggled.
  - **Fullscreen Toggle:** Integrated OS-level fullscreen mode via the top "Maximize" button.
- **Monitoring & Discovery:**
  - **Real Stats:** Real-time CPU usage and RAM percentage polling via Rust `sysinfo`.
  - **Network Panel:** Detailed display of local interfaces, IPs, and MAC addresses.
  - **Live Node Map:** SVG-based radar visualization showing discovered network devices, with integrated `nmap` scanning.
- **File Management:**
  - **GUI File Explorer:** Integrated into the right sidebar.
  - **CLI Sync:** Automatically updates its view to match the Current Working Directory (CWD) of the main terminal session.

### Phase 2: ISO Builder (`os/live-build`)
- **Base:** Kali Rolling (amd64).
- **GUI Stack:** X11 Server, Matchbox Window Manager (no window decorations), and Nodm for automatic login and immediate fullscreen execution of the `SerialOS` binary.
- **Packages:** Pre-configured with the full Kali default toolset plus custom utilities (Nmap, Metasploit, etc.).
- **Status:** The latest production binary (`hacker-os-interface`) is staged and ready for final ISO packaging.

## Final Build Instructions
When ready to generate the bootable image:
```bash
cd os/live-build
sudo lb build
```

## Future Roadmap
- [ ] **Touch Gestures:** Implement swipe-to-switch tabs.
- [ ] **Custom ZSH:** Pre-configure the shell inside the ISO with custom Serial OS prompts and aliases.
- [ ] **Hardware Validation:** Test the bootable ISO on physical touch-enabled tablets/laptops.
