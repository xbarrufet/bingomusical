#!/usr/bin/env python3
"""Proves locals de la lògica de coincidència de backfill_lyrics.py (sense xarxa). Ús: python3 -I test_backfill_lyrics.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import backfill_lyrics as b  # noqa: E402


def item(name, duration, synced=True, artist="X", instrumental=False):
    return {"trackName": name, "artistName": artist, "duration": duration, "instrumental": instrumental,
            "syncedLyrics": "[00:01.00] a" if synced else None, "plainLyrics": "a"}


class BackfillLyricsTest(unittest.TestCase):
    def test_clean_title(self):
        self.assertEqual(b.clean_title('El Tango De Roxanne - From "Moulin Rouge" Soundtrack'), "El Tango De Roxanne")
        self.assertEqual(b.clean_title('Let It Go (From "Frozen")'), "Let It Go")
        self.assertEqual(b.clean_title("Yesterday - Remastered 2009"), "Yesterday")
        self.assertEqual(b.clean_title("Fromage"), "Fromage")

    def test_found_by_exact_get(self):
        state, match = b.classify("Song", "A", 200, lambda p: [], lambda t, a, d: item("Song", 200))
        self.assertEqual(state, "found")

    def test_found_by_search_within_duration(self):
        state, _ = b.classify("Song", "A", 200, lambda p: [item("Song", 205)], lambda *a: None)
        self.assertEqual(state, "found")

    def test_loose_search_needs_same_title_and_close_duration(self):
        calls = []

        def search(params):
            calls.append(params)
            return [] if "artist_name" in params else [item("Song", 202, artist="Altre")]

        state, _ = b.classify("Song", "A", 200, search, lambda *a: None)
        self.assertEqual(state, "found")
        self.assertEqual(len(calls), 2)

    def test_doubtful_when_title_matches_but_duration_does_not(self):
        state, match = b.classify("Song", "A", 200, lambda p: [item("Song", 260)], lambda *a: None)
        self.assertEqual((state, match), ("doubtful", None))

    def test_not_found_and_instrumental(self):
        self.assertEqual(b.classify("Song", "A", 200, lambda p: [], lambda *a: None)[0], "not_found")
        self.assertEqual(b.classify("Song", "A", 200, lambda p: [item("Song", 200, instrumental=True)], lambda *a: None)[0], "not_found")

    def test_other_title_is_not_doubtful(self):
        self.assertEqual(b.classify("Song", "A", 200, lambda p: [item("Other", 200)], lambda *a: None)[0], "found")


if __name__ == "__main__":
    unittest.main()
