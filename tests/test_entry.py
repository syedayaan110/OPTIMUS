import io
import json
import sys
import tempfile
import threading
import unittest
from contextlib import redirect_stdout
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest.mock import patch
from optimus.__main__ import main
from optimus.router import Router
from scripts.device_gate import errors

class EntryTest(unittest.TestCase):
    def test_cli_reopen(self):
        with tempfile.TemporaryDirectory() as home, patch("getpass.getpass", return_value="portable test phrase"):
            for cmd, expected in [("task Study loops", "#1 added"), ("prepare my week", "Block 1: #1 Study loops"), ("show week", "25-minute study blocks")]:
                with patch.object(sys, "argv", ["optimus", "--home",home,"--command",cmd]), redirect_stdout(io.StringIO()) as output:
                    self.assertEqual(main(), 0)
                    self.assertIn(expected, output.getvalue())

    def test_local_http_wire_contract(self):
        requests = []
        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                requests.append((self.path, json.loads(self.rfile.read(int(self.headers["Content-Length"])))))
                data = {"done":True,"message":{"content":'{"steps":[{"tool":"tasks","args":{}}]}'}}
                self.send_response(200)
                self.end_headers()
                self.wfile.write(json.dumps(data).encode())
            def log_message(self, *args):
                pass
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        import urllib.request
        real_request = urllib.request.Request
        def isolated_request(url, **kwargs):
            self.assertEqual(url, "http://127.0.0.1:11434/api/chat")
            return real_request(f"http://127.0.0.1:{server.server_port}/api/chat", **kwargs)
        try:
            with patch("optimus.router.urllib.request.Request", side_effect=isolated_request):
                self.assertEqual(Router("test-model","").model("my pending work"), [{"tool":"tasks","args":{}}])
        finally:
            server.shutdown()
            server.server_close()
            thread.join()
        path, body = requests[0]
        self.assertEqual(path, "/api/chat")
        self.assertEqual(body["model"], "test-model")
        self.assertFalse(body["stream"])

    def test_voice_score(self):
        self.assertEqual(errors("a b c", "a x c"), (1,3))
        self.assertEqual(errors("کل صبح", "کل صبح"), (0,2))
        self.assertEqual(errors("Study now", ""), (2,2))

if __name__ == "__main__":
    unittest.main()
