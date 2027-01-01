#!/usr/bin/env python3
"""Compila o Blood para WebAssembly e gera um unico dist/index.html."""
import base64, pathlib, subprocess

root = pathlib.Path(__file__).resolve().parent.parent
wasm = root / "dist" / "reator.wasm"
wasm.parent.mkdir(exist_ok=True)
subprocess.run(["blood", "build", "reator.r_root",
                "--target", "wasm32-unknown-unknown", "--emit", "cdylib", "-o", str(wasm)], cwd=root, check=True)
html = (root / "web" / "index.html").read_text()
html = html.replace("__WASM__", base64.b64encode(wasm.read_bytes()).decode())
html = html.replace("__JS__", (root / "web" / "game.js").read_text())
(root / "dist" / "index.html").write_text(html)
wasm.unlink()
print("ok: dist/index.html")
