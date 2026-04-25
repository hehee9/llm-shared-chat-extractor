import json
import unittest

from llm_shared_chat.extractor import (
    _decode_react_router_table,
    _get_chatgpt_share_data,
    _parse_batchexecute_response,
    _strip_think_blocks,
    detect_share_url,
)


class ParserUnitTests(unittest.TestCase):
    def test_detect_share_url(self):
        self.assertEqual(detect_share_url("https://chatgpt.com/share/abc?x=1").service, "chatgpt")
        self.assertEqual(detect_share_url("https://claude.ai/share/abc").share_id, "abc")
        self.assertEqual(detect_share_url("https://gemini.google.com/share/abc#frag").url, "https://gemini.google.com/share/abc")
        self.assertIsNone(detect_share_url("https://example.com/share/abc"))

    def test_decode_chatgpt_loader_table_minimal(self):
        table = [
            {"loaderData": 1},
            {"routes/share.abc": 2},
            {"serverResponse": 3},
            {"data": 4},
            {"title": 5, "linear_conversation": 6},
            "Fixture title",
            [],
        ]
        decoded = _decode_react_router_table(table)
        data = _get_chatgpt_share_data(decoded)
        self.assertEqual(data["title"], "Fixture title")

    def test_parse_gemini_batch_response(self):
        payload = [["wrb.fr", "ujx1Bf", json.dumps([[None, [[[], None, [["hello"]], [[["r1", ["world"]]]]]]]]), None]]
        raw = ")]}'\n" + json.dumps(payload)
        self.assertIsInstance(_parse_batchexecute_response(raw, "ujx1Bf"), list)

    def test_strip_think_blocks(self):
        self.assertEqual(_strip_think_blocks("a<think>hidden</think>b"), "ab")


if __name__ == "__main__":
    unittest.main()
