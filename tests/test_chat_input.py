import unittest
from optimus.chat_input import route_input

class ChatInputTest(unittest.TestCase):
    def test_question(self):
        self.assertEqual(route_input("Explain Python"), "ask Explain Python")
    def test_offline_action(self):
        self.assertEqual(route_input("task Study"), "task Study")
    def test_explicit_plan(self):
        self.assertEqual(route_input("plan: prepare something"), "prepare something")
    def test_external_action(self):
        self.assertEqual(route_input("send email"), "send email")
