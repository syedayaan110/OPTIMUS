import argparse
from getpass import getpass
import os
from pathlib import Path

import uvicorn

from .service import Owner, Settings, create_app


def main():
    p = argparse.ArgumentParser(description="Start the OPTIMUS owner service.")
    p.add_argument("--home", type=Path, default=Path.home() / "OptimusLocal")
    p.add_argument("--port", type=int, default=8731)
    args = p.parse_args()
    settings = Settings(args.home.resolve(),args.port)
    phrase = None
    if os.name != "nt":
        phrase = getpass("Vault passphrase (at least 12 characters for a new vault): ")
        if not (settings.home / "brain.sqlite3").exists() and phrase != getpass("Repeat passphrase: "):
            p.error("Passphrases did not match.")
    owner = Owner(settings,phrase)
    app = create_app(owner)
    print("OPTIMUS on",settings.endpoint)
    print("Private session token (keep this terminal private)",owner.key)
    uvicorn.run(app,host="127.0.0.1",port=settings.port,access_log=False,proxy_headers=False,
                log_level="warning",workers=1,limit_concurrency=32)


if __name__ == "__main__":
    main()
