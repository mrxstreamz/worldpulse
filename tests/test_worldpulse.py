import json
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

import worldpulse as wp

NOW = datetime(2026, 12, 30, 8, tzinfo=timezone.utc)
FEED = {"name": "Test", "topic": "world"}


class PipelineTests(unittest.TestCase):
    def test_url_and_normalization(self):
        article = wp.normalize_entry({"title": "India &amp; Japan discuss trade",
            "link": "https://example.org/a?utm_source=x&id=2#section",
            "published": "2026-12-30T07:00:00Z", "summary": "<p>Trade talks</p>"}, FEED, NOW)
        self.assertEqual(article["url"], "https://example.org/a?id=2")
        self.assertEqual(article["title"], "India & Japan discuss trade")
        self.assertEqual(article["description"], "Trade talks")
        self.assertEqual(article["date_basis"], "published")
        self.assertEqual(wp.canonical_url("file:///tmp/x"), "")

    def test_missing_date_is_explicit(self):
        article = wp.normalize_entry({"title": "A report", "link": "https://example.org/"}, FEED, NOW)
        self.assertEqual(article["date_basis"], "first_seen")
        self.assertEqual(article["published_at"], NOW.isoformat())

    def test_comment_link_is_not_a_summary(self):
        article = wp.normalize_entry({"title": "A report", "link": "https://example.org/",
                                      "summary": "<a href='https://example.org/'>Comments</a>"}, FEED, NOW)
        self.assertEqual(article["description"], "")
        self.assertEqual(wp.fallback_story([article], [])["summary"], "Read the original report for details.")

    def test_clusters_and_locations(self):
        def article(title, link):
            return wp.normalize_entry({"title": title, "link": link}, FEED, NOW)
        a = article("India Japan leaders announce trade agreement", "https://example.org/a")
        b = article("India Japan leaders announce trade agreement", "https://example.org/b")
        c = article("France researchers publish astronomy findings", "https://example.org/c")
        groups = wp.cluster_articles([a, b, c])
        self.assertEqual([len(g) for g in groups], [2, 1])
        places = wp.read_json(wp.ROOT / "config" / "places.json")
        self.assertEqual({p["name"] for p in wp.find_places(groups[0], places)}, {"India", "Japan"})
        self.assertEqual(wp.find_places([{"title": "Unlocated global trends"}], places), [])

    def test_fallback_and_message_size(self):
        a = wp.normalize_entry({"title": "India trade update", "link": "https://example.org/a",
                                "summary": "A short report."}, FEED, NOW)
        with patch.dict("os.environ", {"OPENAI_API_KEY": ""}):
            stories, mode = wp.summarize([[a]], wp.read_json(wp.ROOT / "config" / "places.json"))
        self.assertEqual(mode, "headlines")
        self.assertEqual(stories[0]["sources"][0]["url"], a["url"])
        edition = {"date": "2026-12-30", "stories": stories * 30}
        chunks = wp.telegram_chunks(edition)
        self.assertTrue(all(len(c) <= 4096 for c in chunks))
        self.assertIn(a["url"], chunks[0])

    def test_invalid_ai_uses_fallback(self):
        a = wp.normalize_entry({"title": "India trade update", "link": "https://example.org/a"}, FEED, NOW)
        with patch.dict("os.environ", {"OPENAI_API_KEY": "test"}), patch("worldpulse.requests.post") as post:
            post.return_value.json.return_value = {"choices": [{"message": {"content": json.dumps({"stories": []})}}]}
            stories, mode = wp.summarize([[a]], [])
        self.assertEqual(mode, "headlines")
        self.assertEqual(stories[0]["headline"], "India trade update")

    def test_local_ai_is_used_without_an_api_key(self):
        article = wp.normalize_entry({"title": "India trade update", "link": "https://example.org/a"}, FEED, NOW)
        def edit(stories):
            stories[0]["summary"] = "A local summary of the report."
            return 1
        with patch.dict("os.environ", {"OPENAI_API_KEY": ""}), \
             patch("local_ai.model_available", return_value=True), patch("local_ai.summarize_stories", side_effect=edit):
            stories, mode = wp.summarize([[article]], [])
        self.assertEqual(mode, "ai")
        self.assertEqual(stories[0]["summary"], "A local summary of the report.")

    def test_local_summary_keeps_source_wording(self):
        import local_ai
        source = "The storm reached California. Officials warned of flooding. Schools closed on Monday."
        result = local_ai.select_source_sentences(source, "Officials warned of flooding in 2040. Schools closed.")
        self.assertIn("Officials warned of flooding.", result)
        self.assertNotIn("2040", result)
        self.assertTrue(all(sentence in source for sentence in result.split(". ")))

    def test_ai_selects_only_known_candidates(self):
        articles = [wp.normalize_entry({"title": f"Report {i}", "link": f"https://example.org/{i}",
                    "summary": "A report."}, FEED, NOW) for i in range(12)]
        chosen = list(reversed(articles))[:10]
        edits = [{"id": a["id"], "headline": a["title"], "summary": "A short summary.",
                  "category": "world"} for a in chosen]
        with patch.dict("os.environ", {"OPENAI_API_KEY": "test"}), patch("worldpulse.requests.post") as post:
            post.return_value.json.return_value = {"choices": [{"message": {"content": json.dumps({"stories": edits})}}]}
            stories, mode = wp.summarize([[a] for a in articles], [])
        self.assertEqual(mode, "ai")
        self.assertEqual([s["id"] for s in stories], [a["id"] for a in chosen])

    def test_failed_feed_does_not_stop_collection(self):
        a = wp.normalize_entry({"title": "India trade update", "link": "https://example.org/a"}, FEED, NOW)
        def fetch(feed, now):
            if feed["name"] == "Bad":
                raise ValueError("unavailable")
            return [a]
        with patch("worldpulse.fetch_feed", side_effect=fetch):
            items, failures = wp.collect([FEED, {"name": "Bad"}], NOW, set())
        self.assertEqual(len(items), 1)
        self.assertEqual(failures, ["Bad"])
        with patch("worldpulse.fetch_feed", return_value=[a]):
            self.assertEqual(wp.collect([FEED], NOW, {a["id"]})[0], [])


if __name__ == "__main__":
    unittest.main()
