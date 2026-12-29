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



class LocalModelTest(unittest.TestCase):
    def test_multiline_reply_and_real_request_without_structured_format(self):
        router = Router("fast", "")
        raw = json.dumps({"done": True, "message": {"content": "Line one\nLine two"}}).encode()
        with patch.object(router.http, "open") as send:
            send.return_value.__enter__.return_value.read.return_value = raw
            self.assertEqual(router.model("hello", chat=True), "Line one\nLine two")
            self.assertNotIn("format", json.loads(send.call_args.args[0].data))

    def test_bad_model_packets_fail_with_a_controlled_error(self):
        packets = [
            b"x" * 65537, b"not JSON", b"null", b"[]", b'{"done":false}',
            b'{"done":true,"message":null}',
            b'{"done":true,"done_reason":"length","message":{"content":"incomplete"}}',
            b'{"done":true,"message":{"content":"  "}}',
            b'{"done":true,"message":{"content":"bad\\u0001text"}}',
        ]
        for raw in packets:
            with self.subTest(raw=raw[:60]), self.assertRaises(ValueError):
                Router._reply(raw)

    def test_first_model_failure_uses_distinct_local_fallback(self):
        router = Router("fast", "strong")
        with patch.object(router, "request", side_effect=[OSError("private-text"), "Answer"]) as ask:
            with self.assertLogs("optimus.router", level="INFO") as log:
                self.assertEqual(router.model("Compare two methods", chat=True), "Answer")
        self.assertEqual([call.args[0] for call in ask.call_args_list], ["strong", "fast"])
        self.assertNotIn("private-text", str(log.output))
        self.assertEqual(len(router.history), 2)

    def test_model_failure_keeps_history_unchanged_and_never_retries_same_name(self):
        router = Router("same", "same")
        with patch.object(router, "request", return_value="{}") as request:
            with self.assertRaises(ValueError):
                router.model("make a plan")
        request.assert_called_once()
        self.assertFalse(router.history)

    def test_only_five_completed_chat_turns_are_retained(self):
        router = Router("fast", "")
        with patch.object(router, "request", return_value="Answer"):
            for index in range(8):
                router.model(f"question {index}", chat=True)
        self.assertEqual(len(router.history), 10)
        self.assertEqual(router.history[0]["content"], "question 3")
        self.assertEqual(len(router._messages("tasks", chat=False)), 2)

    def test_remote_backed_tag_is_rejected_before_network_access(self):
        router = Router("cloud:demo", "")
        with patch.object(router.http, "open") as send, self.assertRaises(ValueError):
            router.model("hello", chat=True)
        send.assert_not_called()

    def test_interactive_help_and_exit(self):
        with tempfile.TemporaryDirectory() as home, patch("getpass.getpass", return_value="unit test phrase"):
            with patch.object(sys, "argv", ["optimus", "--home", home]), redirect_stdout(io.StringIO()) as output:
                with patch("builtins.input", side_effect=["help", "exit"]):
                    self.assertEqual(main(), 0)
                with patch("builtins.input", side_effect=EOFError):
                    self.assertEqual(main(), 0)
                self.assertIn("OPTIMUS ready", output.getvalue())


if __name__ == "__main__":
    unittest.main()
