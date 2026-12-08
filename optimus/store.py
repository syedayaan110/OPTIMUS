"""Authenticated records and an atomic unit of work. No plaintext SQLite indexes."""
import getpass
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
    def __init__(self, folder, passphrase=None):
        folder = Path(folder)
        self.folder = folder
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.db = sqlite3.connect(folder / "brain.sqlite3", timeout=5, isolation_level=None)
        self.db.execute("PRAGMA trusted_schema=OFF")
        try:
            with self.transaction():
                self.db.execute("CREATE TABLE IF NOT EXISTS vault(k TEXT PRIMARY KEY,v BLOB NOT NULL)")
                self.db.execute("CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY, id TEXT UNIQUE, v BLOB NOT NULL)")
                row = self.db.execute("SELECT v FROM vault WHERE k='key'").fetchone()
                meta = json.loads(row[0]) if row else {}
                mode = meta.get("mode", "dpapi" if os.name == "nt" and passphrase is None else "passphrase")
                if mode == "dpapi":
                    import win32crypt
                    if row:
                        key = win32crypt.CryptUnprotectData(bytes.fromhex(meta["wrapped"]), None, None, None, 1)[1]
                    else:
                        key = AESGCM.generate_key(bit_length=256)
                        wrapped = win32crypt.CryptProtectData(key, "OPTIMUS", None, None, None, 1)
                        meta = {"mode": mode, "wrapped": wrapped.hex()}
                elif mode == "passphrase":
                    phrase = passphrase if passphrase is not None else getpass.getpass("Vault passphrase: ")
                    if not row and (len(phrase) < 12 or (passphrase is None and phrase != getpass.getpass("Repeat passphrase: "))):
                        raise ValueError("New vault needs a matching passphrase of at least 12 characters.")
                    salt = bytes.fromhex(meta["salt"]) if row else os.urandom(16)
                    key = Scrypt(salt=salt, length=32, n=32768, r=8, p=1).derive(phrase.encode())
                    meta = {"mode": mode, "salt": salt.hex()}
                else:
                    raise ValueError("Unknown vault format")
                self.cipher = AESGCM(key)
                if row:
                    self.read()
                else:
                    self.db.execute("INSERT INTO vault VALUES ('key',?)", (json.dumps(meta),))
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
        self.db.execute("INSERT OR REPLACE INTO vault VALUES ('state',?)", (self.pack("state-v1", obj),))

    def log(self, **record):
        identifier = uuid.uuid4().hex
        record.update(time=timestamp(), trace=identifier, api_inr=0)
        self.db.execute("INSERT INTO audit(id,v) VALUES (?,?)", (identifier, self.pack(identifier, record)))
        return identifier

    def logs(self, limit=50):
        return [self.unpack(k, v) for k, v in self.db.execute(
            "SELECT id,v FROM audit ORDER BY seq DESC LIMIT ?", (limit,))]

    def close(self):
        self.db.close()
