#!/usr/bin/env python3
"""Comprueba, sin gcloud, que las credenciales y el resto de no-sitio no se suben.

También fija el fallo de front-qr: un --exclude que empieza por ^ y contiene
otro ^ lo acepta re.compile, pero gcloud ArgList lo parte. Este despliegue no
pasa ningún --exclude.

Ejecutar: python3 -m unittest scripts/test_deploy_exclude.py
"""

from __future__ import annotations

import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import deploy_gcs  # noqa: E402


HTML = "<!DOCTYPE html><html><head><title>connect</title></head><body></body></html>\n"

PUBLIC_FIXTURE = {
    "index.html",
    "pricing",
    "app/dashboard",
    "app/stats",
    "notas",
    "css/app.css",
    "js/app.js",
    "img/mark.png",
    "fonts/inter.woff2",
    "favicon/favicon.ico",
    "favicon/site.webmanifest",
    "locales/es.json",
    "locales/bg.json",
}


def write(path: Path, content: str | bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(content, bytes):
        path.write_bytes(content)
    else:
        path.write_text(content)


def build_fixture(root: Path) -> None:
    write(root / "index.html", HTML)
    write(root / "pricing", HTML)
    write(root / "app" / "dashboard", HTML)
    write(root / "app" / "stats", HTML)
    write(root / "notas", "esto no es html\n")
    write(root / "css" / "app.css", "body{color:#111}\n")
    write(root / "css" / "demo.css", "/* demo */\n")
    write(root / "js" / "app.js", "console.log(1)\n")
    write(root / "js" / "mocks" / "mock-server.js", "export {}\n")
    write(root / "mocks" / "seed.json", "{}\n")
    write(root / "img" / "mark.png", b"\x89PNG\r\n")
    write(root / "fonts" / "inter.woff2", b"wOFF")
    write(root / "favicon" / "favicon.ico", b"\x00\x00\x01\x00")
    write(root / "favicon" / "site.webmanifest", "{}\n")
    write(root / "locales" / "es.json", "{}\n")
    write(root / "locales" / "bg.json", "{}\n")
    write(root / "README.md", "# no\n")
    write(root / "FEATURES.md", "# no\n")
    write(root / "server.js", "not the site\n")
    write(root / "server.cjs", "not the site\n")
    write(root / "package.json", "{}\n")
    write(root / "package-lock.json", "{}\n")
    write(root / ".gitignore", "gha-creds-*.json\n")
    write(root / ".github" / "workflows" / "deploy.yml", "name: Deploy\n")
    write(root / ".git" / "config", "[core]\n")
    write(root / ".claude" / "launch.json", "{}\n")
    write(root / "scripts" / "deploy_gcs.py", "# script\n")
    write(root / "docs" / "openapi.yaml", "openapi: 3.0.0\n")
    write(root / "deploy" / "url-map.yaml", "hostRules: []\n")
    write(root / "tests" / "unit" / "domain.test.js", "test\n")
    write(root / "demo" / "site.html", HTML)
    write(root / "node_modules" / "left-pad" / "index.js", "module.exports=1\n")
    write(root / "gha-creds-123.json", '{"client_id":"secret"}\n')
    write(root / "GHA-CREDS-UPPER.JSON", "{}\n")
    write(root / "css" / "gha-creds-nested.json", "{}\n")
    write(root / "js" / "gha-creds.json", "{}\n")
    (root / "linked-creds.json").symlink_to(root / "gha-creds-123.json")


def extensionless_html(root: Path) -> list[str]:
    found: list[str] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in {".git", "node_modules"}]
        for name in filenames:
            path = Path(dirpath) / name
            if path.suffix or path.is_symlink() or not path.is_file():
                continue
            try:
                raw = path.read_bytes()[:1024]
            except OSError:
                continue
            if deploy_gcs.looks_like_html(raw):
                found.append(path.relative_to(root).as_posix())
    return sorted(found)


class DeployExcludeTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="skrat-connect-fixture-")
        self.root = Path(self._tmp.name)
        build_fixture(self.root)

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_public_html_css_js_and_assets_are_included(self) -> None:
        with tempfile.TemporaryDirectory(prefix="skrat-connect-test-") as tmp:
            staged = deploy_gcs.stage_site(self.root, Path(tmp))
            names = {rel.as_posix() for rel in staged}
        self.assertEqual(names, PUBLIC_FIXTURE)

    def test_credentials_workflows_scripts_and_docs_are_excluded(self) -> None:
        excluded = [
            "gha-creds-123.json",
            "GHA-CREDS-UPPER.JSON",
            "css/gha-creds-nested.json",
            "js/gha-creds.json",
            ".github/workflows/deploy.yml",
            "scripts/deploy_gcs.py",
            "README.md",
            "FEATURES.md",
            "package.json",
            "package-lock.json",
            "server.js",
            "server.cjs",
            ".gitignore",
            "js/mocks/mock-server.js",
            "css/demo.css",
            "docs/openapi.yaml",
            "deploy/url-map.yaml",
            "tests/unit/domain.test.js",
            "demo/site.html",
            "node_modules/left-pad/index.js",
        ]
        for name in excluded:
            with self.subTest(name=name):
                self.assertTrue(
                    deploy_gcs.is_excluded(Path(name)) or deploy_gcs.is_credentials(Path(name).name),
                    f"{name} debería excluirse",
                )
        for name in PUBLIC_FIXTURE:
            with self.subTest(public=name):
                self.assertFalse(deploy_gcs.is_excluded(Path(name)), f"{name} es público")

    def test_html_and_assets_get_cache_headers(self) -> None:
        expect = {
            "index.html": ("text/html; charset=utf-8", "public, no-cache"),
            "pricing": ("text/html; charset=utf-8", "public, no-cache"),
            "app/dashboard": ("text/html; charset=utf-8", "public, no-cache"),
            "app/stats": ("text/html; charset=utf-8", "public, no-cache"),
            "notas": ("application/octet-stream", "public, max-age=300"),
            "css/app.css": ("text/css; charset=utf-8", "public, max-age=300"),
            "js/app.js": ("text/javascript; charset=utf-8", "public, max-age=300"),
            "img/mark.png": ("image/png", "public, max-age=86400"),
            "fonts/inter.woff2": ("font/woff2", "public, max-age=86400"),
            "favicon/favicon.ico": ("image/x-icon", "public, max-age=86400"),
            "favicon/site.webmanifest": ("application/manifest+json", "public, max-age=86400"),
            "locales/es.json": ("application/json; charset=utf-8", "public, max-age=300"),
            "locales/bg.json": ("application/json; charset=utf-8", "public, max-age=300"),
        }
        for rel, (ctype, cache) in expect.items():
            path = self.root / rel
            got = (deploy_gcs.content_type_for(path), deploy_gcs.cache_control_for(path))
            self.assertEqual(got, (ctype, cache), rel)

    def test_upload_plan_never_sends_credentials(self) -> None:
        recorded: list[list[str]] = []

        def fake_run(args: list[str], dry_run: bool, capture: bool = False) -> str:
            recorded.append(args)
            return ""

        original_run = deploy_gcs.run_gcloud
        original_list = deploy_gcs.list_remote_objects
        deploy_gcs.run_gcloud = fake_run
        deploy_gcs.list_remote_objects = lambda bucket: {
            "index.html",
            "old/page",
            "gha-creds-already-there.json",
            "css/gha-creds-nested.json",
        }
        try:
            published = deploy_gcs.deploy(self.root, "skratme-connect-prod", delete=True, dry_run=False)
        finally:
            deploy_gcs.run_gcloud = original_run
            deploy_gcs.list_remote_objects = original_list

        uploads = [args for args in recorded if args[:2] == ["storage", "cp"]]
        deletes = [args for args in recorded if args[:2] == ["storage", "rm"]]
        destinations = [args[-1] for args in uploads]
        self.assertFalse(any("gha-creds" in dest.lower() for dest in destinations), destinations)
        self.assertEqual(len(uploads), len(published))
        for args in uploads:
            joined = " ".join(args)
            self.assertNotIn("--exclude", joined)
            self.assertNotIn("rsync", joined)
            self.assertTrue(args[-1].startswith("gs://skratme-connect-prod/"), args[-1])
        removed: list[str] = []
        for args in deletes:
            removed.extend(arg for arg in args if arg.startswith("gs://"))
        for required in (
            "gs://skratme-connect-prod/gha-creds-already-there.json",
            "gs://skratme-connect-prod/css/gha-creds-nested.json",
            "gs://skratme-connect-prod/old/page",
        ):
            self.assertIn(required, removed)
        self.assertNotIn("gs://skratme-connect-prod/index.html", removed)

    def test_empty_repo_does_not_call_gcloud(self) -> None:
        calls: list[list[str]] = []

        def fake_run(args: list[str], dry_run: bool, capture: bool = False) -> str:
            calls.append(args)
            return ""

        original = deploy_gcs.run_gcloud
        deploy_gcs.run_gcloud = fake_run
        try:
            with tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                write(root / "README.md", "# solo esto\n")
                write(root / "gha-creds-123.json", "{}\n")
                write(root / "server.js", "no\n")
                write(root / "server.cjs", "no\n")
                write(root / "docs" / "nota.md", "no\n")
                published = deploy_gcs.deploy(root, "skratme-connect-prod", delete=True, dry_run=False)
        finally:
            deploy_gcs.run_gcloud = original
        self.assertEqual(published, [])
        self.assertEqual(calls, [])

    def test_credentials_inside_source_abort(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            creds = root / "gha-creds-9.json"
            write(creds, "{}\n")
            write(root / "index.html", HTML)
            previous = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
            os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = str(creds)
            try:
                with self.assertRaises(SystemExit) as raised:
                    deploy_gcs.deploy(root, "skratme-connect-prod", delete=False, dry_run=True)
                self.assertIn("directorio del sitio", str(raised.exception))
            finally:
                if previous is None:
                    os.environ.pop("GOOGLE_APPLICATION_CREDENTIALS", None)
                else:
                    os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = previous

    def test_rsync_caret_bug_is_not_used(self) -> None:
        bad = r"^(?:\.git(?:/.*)?|gha-creds-[^/]*\.json)$"
        re.compile(bad)
        self.assertTrue(bad.startswith("^") and bad.count("^") > 1)
        source = Path(__file__).with_name("deploy_gcs.py").read_text(encoding="utf-8")
        self.assertNotIn("--exclude=", source)
        self.assertNotIn('["storage", "rsync"', source)

    def test_real_tree_only_publishes_the_site(self) -> None:
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory(prefix="skrat-connect-real-") as tmp:
            staged = deploy_gcs.stage_site(root, Path(tmp))
            names = [rel.as_posix() for rel in staged]
            for rel in staged:
                path = Path(tmp) / rel
                if deploy_gcs.is_html_file(path):
                    self.assertEqual(deploy_gcs.content_type_for(path), "text/html; charset=utf-8")
                    self.assertEqual(deploy_gcs.cache_control_for(path), "public, no-cache")
        self.assertIn("index.html", names)
        self.assertIn("widget.js", names)
        forbidden = (
            "js/mocks/mock-server.js",
            "css/demo.css",
            "openapi.yaml",
            "deploy/url-map.yaml",
            "README.md",
            "FEATURES.md",
            "BACKEND_HANDOFF.md",
            "server.js",
            "server.cjs",
            "package.json",
            "gha-creds.json",
            "demo/site.html",
        )
        for name in forbidden:
            self.assertNotIn(name, names)
        for name in names:
            self.assertFalse(name.startswith("js/mocks/"), name)
            self.assertFalse(name.startswith("mocks/"), name)
            self.assertFalse(name.startswith("deploy/"), name)
            self.assertFalse(name.startswith("scripts/"), name)
            self.assertFalse(name.startswith("docs/"), name)
            self.assertFalse(name.startswith("tests/"), name)
            self.assertFalse(name.startswith("demo/"), name)
            self.assertFalse(name.startswith(".github/"), name)
            self.assertNotIn("gha-creds", name.lower())
        pages = extensionless_html(root)
        self.assertIn("pricing", pages)
        self.assertIn("app/dashboard", pages)
        self.assertIn("app/conversations", pages)
        self.assertIn("app/widget-preview", pages)


if __name__ == "__main__":
    unittest.main()
