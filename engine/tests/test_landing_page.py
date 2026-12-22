"""What the landing page shows of the engine is what the engine does."""

import importlib.util
import json
from pathlib import Path

WEB = Path(__file__).resolve().parents[2] / "web"
spec = importlib.util.spec_from_file_location("build_landing", WEB / "scripts" / "build_landing.py")
build_landing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build_landing)


def test_the_landing_page_is_up_to_date():
    shown = json.loads((WEB / "src" / "pages" / "landing.json").read_text(encoding="utf8"))
    assert shown == build_landing.build(), "run python web/scripts/build_landing.py"
