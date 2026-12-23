#!/usr/bin/env python3
"""Validate the WEDVIRA PWA PNG install icons without third-party packages."""
from pathlib import Path
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = {
    "wedvira-192.png": (192, 192),
    "wedvira-512.png": (512, 512),
}
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

def main() -> int:
    for filename, dimensions in EXPECTED.items():
        path = ROOT / "public" / "icons" / filename
        data = path.read_bytes()
        if len(data) < 24 or data[:8] != PNG_SIGNATURE or data[12:16] != b"IHDR":
            print(f"FAIL {filename}: invalid or truncated PNG")
            return 1
        actual = struct.unpack(">II", data[16:24])
        if actual != dimensions:
            print(f"FAIL {filename}: expected {dimensions[0]}x{dimensions[1]}, got {actual[0]}x{actual[1]}")
            return 1
        print(f"PASS {filename}: valid PNG header and {actual[0]}x{actual[1]} dimensions")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
