"""Authenticated records and an atomic unit of work. No plaintext SQLite indexes."""

import getpass
import hashlib
import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

IST = timezone(timedelta(hours=5, minutes=30))
EMPTY = {"profile": {}, "tasks": [], "notes": [], "expenses": [], "drafts": []}


def timestamp():
    return datetime.now(IST).isoformat(timespec="seconds")


class Store:
    def __init__(self, folder, passphrase=None, *, unlocked=None):
        folder = Path(folder)
        self.folder = folder
        if unlocked is not None and not (folder / "brain.sqlite3").is_file():
            raise ValueError("Unlocked vault is missing.")
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.db = sqlite3.connect(
            folder / "brain.sqlite3", timeout=5, isolation_level=None
        )
        self.db.execute("PRAGMA trusted_schema=OFF")
        try:
            with self.transaction():
                self.db.execute(
                    "CREATE TABLE IF NOT EXISTS vault(k TEXT PRIMARY KEY,v BLOB NOT NULL)"
                )
                self.db.execute(
                    "CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY, id TEXT UNIQUE, v BLOB NOT NULL)"
                )
                row = self.db.execute("SELECT v FROM vault WHERE k='key'").fetchone()
                if not row and (
                    self.db.execute("SELECT 1 FROM vault LIMIT 1").fetchone()
                    or self.db.execute("SELECT 1 FROM audit LIMIT 1").fetchone()
                ):
                    raise ValueError(
                        "Vault metadata missing. Restore a verified backup."
                    )
                meta = json.loads(row[0]) if row else {}
                audited = meta.get("audit_v1", False)
                mode = meta.get(
                    "mode",
                    "dpapi" if os.name == "nt" and passphrase is None else "passphrase",
                )
                if unlocked is not None:
                    identity, self.cipher = unlocked
                    if not row or identity != (
                        mode,
                        meta.get("wrapped"),
                        meta.get("salt"),
                    ):
                        raise ValueError("Vault identity changed. Restart the service.")
                elif mode == "dpapi":
                    import win32crypt

                    if row:
                        key = win32crypt.CryptUnprotectData(
                            bytes.fromhex(meta["wrapped"]), None, None, None, 1
                        )[1]
                    else:
                        key = AESGCM.generate_key(bit_length=256)
                        wrapped = win32crypt.CryptProtectData(
                            key, "OPTIMUS", None, None, None, 1
                        )
                        meta = {"mode": mode, "wrapped": wrapped.hex()}
                elif mode == "passphrase":
                    phrase = (
                        passphrase
                        if passphrase is not None
                        else getpass.getpass("Vault passphrase: ")
                    )
                    if not row and (
                        len(phrase) < 12
                        or (
                            passphrase is None
                            and phrase != getpass.getpass("Repeat passphrase: ")
                        )
                    ):
                        raise ValueError(
                            "New vault needs a matching passphrase of at least 12 characters."
                        )
                    salt = bytes.fromhex(meta["salt"]) if row else os.urandom(16)
                    key = Scrypt(salt=salt, length=32, n=32768, r=8, p=1).derive(
                        phrase.encode()
                    )
                    meta = {"mode": mode, "salt": salt.hex()}
                else:
                    raise ValueError("Unknown vault format")
                if unlocked is None:
                    self.cipher = AESGCM(key)
                self.session_key = (
                    (mode, meta.get("wrapped"), meta.get("salt")),
                    self.cipher,
                )
                if row:
                    self.read()
                    if audited:
                        self.audit_head()
                else:
                    self.db.execute(
                        "INSERT INTO vault VALUES ('key',?)", (json.dumps(meta),)
                    )
                    self.write(EMPTY)
        except BaseException:
            self.db.close()
            raise

    @contextmanager
    def transaction(self):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
            self.db.commit()
        except BaseException:
            self.db.rollback()
            raise

    def pack(self, name, obj):
        nonce = os.urandom(12)
        payload = json.dumps(obj, ensure_ascii=False, allow_nan=False).encode()
        return nonce + self.cipher.encrypt(nonce, payload, name.encode())

    def unpack(self, name, blob):
        return json.loads(self.cipher.decrypt(blob[:12], blob[12:], name.encode()))

    def read(self):
        blob = self.db.execute("SELECT v FROM vault WHERE k='state'").fetchone()[0]
        return self.unpack("state-v1", blob)

    def write(self, obj):
        self.db.execute(
            "INSERT OR REPLACE INTO vault VALUES ('state',?)",
            (self.pack("state-v1", obj),),
        )

    @staticmethod
    def _link(previous: str, seq: int, identifier: str, encrypted: bytes) -> str:
        # Fixed-size previous digest, SQLite sequence and UUID bind order and content.
        return hashlib.sha256(
            bytes.fromhex(previous)
            + seq.to_bytes(8, "big")
            + uuid.UUID(hex=identifier).bytes
            + encrypted
        ).hexdigest()

    def audit_head(self) -> tuple[int, str]:
        row = self.db.execute("SELECT v FROM vault WHERE k='audit-head'").fetchone()
        if not row:
            raise ValueError("Audit checkpoint missing.")
        seq, digest = self.unpack("audit-head-v1", row[0])
        latest = self.db.execute("SELECT coalesce(max(seq),0) FROM audit").fetchone()[0]
        if latest != seq:
            raise ValueError("Audit length changed.")
        return seq, digest

    def _scan(self, *, legacy: bool = False) -> tuple[int, str]:
        seq, digest = 0, "00" * 32
        for seq, identifier, encrypted in self.db.execute(
            "SELECT seq,id,v FROM audit ORDER BY seq"
        ):
            if legacy and self.unpack(identifier, encrypted).get("trace") != identifier:
                raise ValueError("Legacy event identity mismatch.")
            digest = self._link(digest, seq, identifier, encrypted)
        return seq, digest

    def verify_audit(self) -> int:
        if not self.db.in_transaction:
            with self.transaction():
                return self.verify_audit()
        meta = json.loads(
            self.db.execute("SELECT v FROM vault WHERE k='key'").fetchone()[0]
        )
        if not meta.get("audit_v1"):
            return self._scan(legacy=True)[0]
        expected = self.audit_head()
        if self._scan() != expected:
            raise ValueError("Audit content or order changed.")
        return expected[0]

    def log(self, *, event_id=None, **record):
        if not self.db.in_transaction:
            with self.transaction():
                return self.log(event_id=event_id, **record)
        meta = json.loads(
            self.db.execute("SELECT v FROM vault WHERE k='key'").fetchone()[0]
        )
        if meta.get("audit_v1"):
            seq, previous = self.audit_head()
        else:
            seq, previous = self._scan(legacy=True)
            meta["audit_v1"] = True
            self.db.execute("UPDATE vault SET v=? WHERE k='key'", (json.dumps(meta),))
        identifier = event_id or uuid.uuid4().hex
        record.update(time=timestamp(), trace=identifier, api_inr=0)
        sealed = self.pack(identifier, record)
        self.db.execute(
            "INSERT INTO audit(seq,id,v) VALUES (?,?,?)", (seq + 1, identifier, sealed)
        )
        head = self._link(previous, seq + 1, identifier, sealed)
        self.db.execute(
            "INSERT OR REPLACE INTO vault VALUES ('audit-head',?)",
            (self.pack("audit-head-v1", [seq + 1, head]),),
        )
        return identifier

    def logs(self, limit=50):
        if not self.db.in_transaction:
            with self.transaction():
                return self.logs(limit)
        self.verify_audit()
        return [
            self.unpack(k, v)
            for k, v in self.db.execute(
                "SELECT id,v FROM audit ORDER BY seq DESC LIMIT ?", (limit,)
            )
        ]

    def close(self):
        self.db.close()
