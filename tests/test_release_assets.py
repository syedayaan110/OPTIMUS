"""Public PNGs in the web and native guides must also pass release checks."""

import zlib
from pathlib import Path
from unittest import TestCase

from scripts.check_release import ROOT, inspect


class ReleaseAssets(TestCase):
    def test_public_pngs(self):
        for name in ("web/public/icon-192.png", "docs/workspace-mobile.png"):
            path = ROOT / name
            with self.subTest(name=name):
                self.assertTrue(inspect(path, path.read_bytes()))

    def test_unexpected_binary_and_embedded_secrets(self):
        path = Path("sample.png")
        png = (ROOT / "web/public/icon-192.png").read_bytes()
        self.assertFalse(inspect(path, b"random\0binary"))
        self.assertFalse(inspect(path, png + b"trailing data"))
        self.assertFalse(inspect(path, png[:-12] + b"bad chunk" + png[-12:]))
        data = b"tEXtComment\0ghp_" + b"x" * 30
        length = (len(data) - 4).to_bytes(4, "big")
        chunk = length + data + zlib.crc32(data).to_bytes(4, "big")
        self.assertFalse(inspect(path, png[:-12] + chunk + png[-12:]))
        self.assertFalse(inspect(Path("vault.sqlite3"), png))
        self.assertFalse(inspect(Path("renamed.bin"), png))
