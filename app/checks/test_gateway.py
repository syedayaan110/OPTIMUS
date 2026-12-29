"""Network tests use ephemeral loopback only. Never contact a model provider."""
import http.client
import json
import os
from pathlib import Path
import sys
import threading
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'gateway'))
import service

BODY={"question":"How do loops work?","deep":True,"research":True}

def fixture():
    return {"status":"completed","output":[
        {"type":"web_search_call","status":"completed"},
        {"type":"message","content":[
            {"type":"output_text","text":"Test fixture.","annotations":[
                {"type":"url_citation","url":"https://example.org/fixture"},
                {"type":"url_citation","url":"file:///private"}]}]}]}

class GatewayTest(unittest.TestCase):
    def test_paid_provider_contract(self):
        def fake(url,body,key):
            self.assertEqual(key,"unit-test-only")
            self.assertEqual(url,"https://api.openai.com/v1/responses")
            self.assertFalse(body["store"])
            self.assertEqual(body["reasoning"]["effort"],"high")
            self.assertEqual(body["max_tool_calls"],3)
            self.assertEqual(body["tools"],[{"type":"web_search"}])
            self.assertNotIn(key,json.dumps(body))
            return fixture()
        with patch.dict(os.environ,OPENAI_API_KEY="unit-test-only"):
            result=service.answer(BODY,"openai",fake)
        self.assertIn("https://example.org/fixture",result)
        self.assertNotIn("file:",result)
    def test_citation_required(self):
        r=fixture()
        r["output"][1]["content"][0]["annotations"]=[]
        with self.assertRaises(ValueError):service.extract(r,True)
        r=fixture()
        del r["output"][0]
        with self.assertRaises(ValueError):service.extract(r,True)
    def test_incomplete(self):
        r=fixture();r["status"]="incomplete"
        with self.assertRaises(ValueError):service.extract(r,False)
    def test_ollama(self):
        def fake(url,payload):
            self.assertTrue(url.startswith('http://127.0.0.1:'))
            self.assertEqual(payload["messages"][1]["content"],BODY["question"])
            return {"message":{"content":"test"}}
        self.assertIn("No web search",service.answer(BODY,"ollama",fake))
    def test_privacy(self):
        for q in ["password is example","OTP 123456","ABCTH1111K","", "q"*501]:
            with self.subTest(q=q),self.assertRaises(ValueError):service.validate({**BODY,"question":q})
        with self.assertRaises(ValueError):service.validate({**BODY,"notes":["private"]})
    def test_offline_request(self):
        r=service.payload('hi',False,False)
        self.assertNotIn("tools",r)
        self.assertEqual(r["reasoning"]["effort"],'low')
    def test_port(self):
        with tempfile.TemporaryDirectory() as tmp,service.HTTPServer(('127.0.0.1',0),service.Handler) as srv:
            srv.token='x'*40
            srv.limit=1
            srv.provider='ollama'
            srv.quota=Path(tmp)/'quota.db'
            thread=threading.Thread(target=srv.serve_forever,daemon=True)
            thread.start()
            def post(token,body):
                h=http.client.HTTPConnection('127.0.0.1',srv.server_port,timeout=3)
                h.request('POST','/ask',json.dumps(body),{'Authorization':'Bearer '+token,'Content-Type':'application/json'})
                response=h.getresponse()
                response.read()
                h.close()
                return response.status
            try:
                with patch.object(service,'answer',return_value="safe fixture") as provider:
                    self.assertEqual(401,post('wrong',BODY))
                    self.assertEqual(400,post(srv.token,{**BODY,"notes":[]}))
                    self.assertEqual(200,post(srv.token,BODY))
                    self.assertEqual(429,post(srv.token,BODY))
                    provider.assert_called_once()
                    self.assertNotIn(BODY["question"].encode(),srv.quota.read_bytes())
            finally:
                srv.shutdown()
                thread.join()
if __name__=="__main__":unittest.main()
