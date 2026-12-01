import subprocess
import sys
import unittest
from pathlib import Path

from demo import EXAMPLES, audit_guidance, respond


class DemoTests(unittest.TestCase):
    def test_guidance_uses_its_own_scripted_responses(self):
        for name, example in EXAMPLES.items():
            with self.subTest(name=name):
                self.assertEqual(respond(example, "hint"), example.hint)
                self.assertEqual(respond(example, "diagnosis"), example.diagnosis)
                self.assertNotEqual(example.hint, example.solution)
                self.assertNotEqual(example.diagnosis, example.solution)

    def test_requested_solution_returns_the_full_script(self):
        for name, example in EXAMPLES.items():
            with self.subTest(name=name):
                self.assertEqual(respond(example, "solution"), example.solution)

    def test_unsupported_request_does_not_fall_back_to_a_solution(self):
        with self.assertRaises(ValueError):
            respond(EXAMPLES["linear"], "other")

    def test_audit_cli_reports_the_fixture_denominator(self):
        self.assertEqual(audit_guidance(), (0, 4))
        script = Path(__file__).with_name("demo.py")
        result = subprocess.run(
            [sys.executable, str(script), "--audit"], capture_output=True, text=True, check=True
        )
        self.assertIn("0/4 guidance responses", result.stdout)
        self.assertIn("not a leakage detector", result.stdout)


if __name__ == "__main__":
    unittest.main()
