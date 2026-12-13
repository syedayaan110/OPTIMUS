"""Serve only the four application assets. No mount of the source or user folders."""

from pathlib import Path

from fastapi.responses import FileResponse


def attach(app):
    root = Path(__file__).with_name("ui")

    @app.get("/")
    def page():
        return FileResponse(root / "index.html")

    @app.get("/client.js")
    def script():
        return FileResponse(root / "client.js", media_type="text/javascript")

    @app.get("/client.css")
    def style():
        return FileResponse(root / "client.css", media_type="text/css")

    @app.get("/mark.svg")
    def icon():
        return FileResponse(root / "mark.svg", media_type="image/svg+xml")
