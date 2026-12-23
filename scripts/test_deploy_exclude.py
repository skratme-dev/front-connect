#!/usr/bin/env python3
"""Comprueba, sin gcloud, que las credenciales y el resto de no-sitio no se suben.

También fija el fallo de front-qr: un --exclude que empieza por ^ y contiene
otro ^ lo acepta re.compile, pero gcloud ArgList lo parte. Este despliegue no
pasa ningún --exclude.
"""

from __future__ import annotations

import os
import re
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import deploy_gcs  # noqa: E402


HTML = "<!DOCTYPE html><html><head><title>connect</title></head><body></body></html>\n"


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


def assert_metadata(root: Path) -> None:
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
        path = root / rel
        got = (deploy_gcs.content_type_for(path), deploy_gcs.cache_control_for(path))
        if got != (ctype, cache):
            raise SystemExit(f"{rel}: esperado {ctype} / {cache}, obtenido {got}")


def assert_names(names: list[str], expected: set[str] | None = None) -> None:
    if expected is not None and set(names) != expected:
        raise SystemExit(f"El directorio de subida no es el sitio público: {sorted(names)}")
    for name in names:
        rel = Path(name)
        if (
            deploy_gcs.is_excluded(rel)
            or deploy_gcs.is_credentials(rel.name)
            or "gha-creds" in name.lower()
            or any(part in deploy_gcs.EXCLUDED_DIRS for part in rel.parts)
            or name.startswith("js/mocks/")
            or name.startswith("mocks/")
            or name == "css/demo.css"
            or name.startswith("deploy/")
            or rel.name.lower() in {"server.js", "server.cjs", "package.json", "package-lock.json"}
            or deploy_gcs.is_readme(rel.name)
            or rel.name.lower().endswith(".md")
        ):
            raise SystemExit(f"Un archivo que no es del sitio entraría en la subida: {name}")


def assert_stage(root: Path) -> list[str]:
    with tempfile.TemporaryDirectory(prefix="skrat-connect-test-") as tmp:
        staged = deploy_gcs.stage_site(root, Path(tmp))
        names = [rel.as_posix() for rel in staged]
    expected = {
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
    assert_names(names, expected)
    return names


def assert_upload_plan(root: Path) -> None:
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
        published = deploy_gcs.deploy(root, "skratme-connect-prod", delete=True, dry_run=False)
    finally:
        deploy_gcs.run_gcloud = original_run
        deploy_gcs.list_remote_objects = original_list

    uploads = [args for args in recorded if args[:2] == ["storage", "cp"]]
    deletes = [args for args in recorded if args[:2] == ["storage", "rm"]]
    destinations = [args[-1] for args in uploads]
    if any("gha-creds" in dest.lower() for dest in destinations):
        raise SystemExit(f"El plan de subida incluye credenciales: {destinations}")
    if len(uploads) != len(published):
        raise SystemExit(f"Subidas {len(uploads)} != archivos públicos {len(published)}")
    for args in uploads:
        joined = " ".join(args)
        if "--exclude" in joined or "rsync" in joined:
            raise SystemExit(f"La subida no debe usar rsync --exclude: {joined}")
        if not args[-1].startswith("gs://skratme-connect-prod/"):
            raise SystemExit(f"Destino inesperado: {args[-1]}")
    removed: list[str] = []
    for args in deletes:
        removed.extend(arg for arg in args if arg.startswith("gs://"))
    for required in (
        "gs://skratme-connect-prod/gha-creds-already-there.json",
        "gs://skratme-connect-prod/css/gha-creds-nested.json",
        "gs://skratme-connect-prod/old/page",
    ):
        if required not in removed:
            raise SystemExit(f"No se borraría {required}. Plan: {removed}")
    if "gs://skratme-connect-prod/index.html" in removed:
        raise SystemExit("El plan borraría index.html, que sí es del sitio.")


def assert_empty_does_not_call_gcloud() -> None:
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
    if published or calls:
        raise SystemExit(f"Un repo sin sitio no debe llamar a gcloud. published={published} calls={calls}")


def assert_creds_inside_source_abort() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        creds = root / "gha-creds-9.json"
        write(creds, "{}\n")
        write(root / "index.html", HTML)
        previous = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
        os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = str(creds)
        try:
            try:
                deploy_gcs.deploy(root, "skratme-connect-prod", delete=False, dry_run=True)
            except SystemExit as exc:
                if "directorio del sitio" not in str(exc):
                    raise SystemExit(f"El aborto por credenciales no es el esperado: {exc}") from exc
            else:
                raise SystemExit("No abortó cuando las credenciales estaban dentro del sitio.")
        finally:
            if previous is None:
                os.environ.pop("GOOGLE_APPLICATION_CREDENTIALS", None)
            else:
                os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = previous


def assert_rsync_caret_bug_is_not_used() -> None:
    """Python acepta el patrón que gcloud rechaza. El script no lo usa."""
    bad = r"^(?:\.git(?:/.*)?|gha-creds-[^/]*\.json)$"
    re.compile(bad)
    if not (bad.startswith("^") and bad.count("^") > 1):
        raise SystemExit("El patrón de ejemplo ya no reproduce el fallo de ArgList.")
    source = Path(__file__).with_name("deploy_gcs.py").read_text(encoding="utf-8")
    if "--exclude=" in source or '["storage", "rsync"' in source:
        raise SystemExit("deploy_gcs.py ha vuelto a usar rsync --exclude.")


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


def assert_real_tree() -> list[str]:
    root = Path(__file__).resolve().parents[1]
    with tempfile.TemporaryDirectory(prefix="skrat-connect-real-") as tmp:
        staged = deploy_gcs.stage_site(root, Path(tmp))
        names = [rel.as_posix() for rel in staged]
        for rel in staged:
            path = Path(tmp) / rel
            if deploy_gcs.is_html_file(path):
                ctype = deploy_gcs.content_type_for(path)
                cache = deploy_gcs.cache_control_for(path)
                if ctype != "text/html; charset=utf-8" or cache != "public, no-cache":
                    raise SystemExit(f"{rel.as_posix()}: HTML con metadatos {ctype} / {cache}")
    assert_names(names)
    if names and "index.html" not in names:
        raise SystemExit("El sitio público no incluye index.html")
    for forbidden in (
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
    ):
        if forbidden in names:
            raise SystemExit(f"El árbol real publicaría {forbidden}")
    for name in names:
        if (
            name.startswith("js/mocks/")
            or name.startswith("mocks/")
            or name.startswith("deploy/")
            or name.startswith("scripts/")
            or name.startswith("docs/")
            or name.startswith("tests/")
            or "gha-creds" in name.lower()
        ):
            raise SystemExit(f"El árbol real publicaría {name}")
    pages = extensionless_html(root)
    app_pages = [name for name in pages if name == "app" or name.startswith("app/")]
    root_pages = [name for name in pages if "/" not in name]
    print(f"Páginas HTML sin extensión en la raíz: {root_pages or '(ninguna)'}")
    print(f"Páginas HTML sin extensión en app/: {app_pages or '(ninguna)'}")
    html_pages = [name for name in names if name.endswith(".html") or name in pages]
    print(f"HTML publicado (con y sin extensión): {html_pages}")
    return names


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="skrat-connect-fixture-") as tmp:
        root = Path(tmp)
        build_fixture(root)
        assert_metadata(root)
        names = assert_stage(root)
        assert_upload_plan(root)
    assert_empty_does_not_call_gcloud()
    assert_creds_inside_source_abort()
    assert_rsync_caret_bug_is_not_used()
    real = assert_real_tree()
    print(f"OK: {len(names)} archivos públicos en el fixture; gha-creds-*.json no se sube.")
    print(f"Árbol real: {len(real)} archivos públicos.")
    for name in real:
        print(f"  {name}")


if __name__ == "__main__":
    main()
