import argparse
import os
import socket
import sys
import webbrowser
from getpass import getpass
from pathlib import Path
from threading import Timer

import uvicorn

from .inference import attach, selection
from .knowledge import attach as attach_knowledge
from .perception import attach as attach_perception
from .service import WORKSPACES, Owner, Settings, create_app
from .web import attach as attach_web


def main():
    p = argparse.ArgumentParser(description="Start the OPTIMUS owner service.")
    p.add_argument("--home", type=Path, default=Path.home() / "OptimusLocal")
    p.add_argument("--workspace", choices=WORKSPACES, default="personal")
    p.add_argument(
        "--offline", action="store_true", help="Disable online source lookup."
    )
    p.add_argument(
        "--no-capture", action="store_true", help="Disable media transcription and OCR."
    )
    p.add_argument("--port", type=int, default=8731)
    p.add_argument(
        "--models", type=Path, default=Path.home() / "OptimusModels" / "qwen3-4b"
    )
    p.add_argument("--context", type=int, choices=(2048, 4096, 8192), default=4096)
    p.add_argument(
        "--cuda",
        action="store_true",
        help="For a separately verified CUDA build and NVIDIA GPU only.",
    )
    p.add_argument(
        "--open",
        action="store_true",
        help="Open the local sign-in page in your web browser.",
    )
    args = p.parse_args()
    settings = Settings(
        args.home.resolve(),
        args.port,
        args.workspace,
        not args.offline,
        not args.no_capture,
    )
    phrase = None
    if os.name != "nt":
        phrase = getpass("Vault passphrase (at least 12 characters for a new vault): ")
        if not (settings.home / "brain.sqlite3").exists() and phrase != getpass(
            "Repeat passphrase: "
        ):
            p.error("Passphrases did not match.")
    owner = Owner(settings, phrase)
    del phrase
    app = create_app(owner)
    attach(app, owner, selection(args.models.resolve(), args.context, args.cuda))
    attach_knowledge(app, owner)
    attach_perception(app, owner)
    attach_web(app)
    if not sys.stdout.isatty():
        p.error("Use an interactive terminal. Session credentials must not be logged.")
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(("127.0.0.1", settings.port))
    print("OPTIMUS on", settings.endpoint)
    print("Private session token (keep this terminal private)", owner.key)
    server = uvicorn.Server(
        uvicorn.Config(
            app,
            host="127.0.0.1",
            port=settings.port,
            access_log=False,
            proxy_headers=False,
            log_level="warning",
            workers=1,
            limit_concurrency=32,
        )
    )
    try:
        if args.open:
            opener = Timer(1.2, webbrowser.open, args=(settings.endpoint,))
            opener.daemon = True
            opener.start()
        server.run(sockets=[sock])
    finally:
        sock.close()
        app.state.session.stop()


if __name__ == "__main__":
    main()
