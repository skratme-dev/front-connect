#!/usr/bin/env python3
"""Publica el front de Connect en gs://skratme-connect-prod.

Copia solo los archivos públicos a un directorio temporal y sube ese
directorio. No usa `gcloud storage rsync --exclude`: en front-qr un patrón
que empezaba por ^ y contenía otro ^ (dentro de [^/]) hacía que ArgList lo
partiera y gcloud fallara con PatternError.

No invalida la CDN: la cuenta de servicio no tiene ese permiso.
"""

from __future__ import annotations

import argparse
import fnmatch
import os
import shlex
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

EXCLUDED_DIRS = {
    ".git",
    ".github",
    ".claude",
    "scripts",
    "docs",
    "deploy",
    "demo",
    "tests",
    "mocks",
    "node_modules",
    "dist",
    "__pycache__",
}
EXCLUDED_ROOT_FILES = {
    ".gitignore",
    ".gitattributes",
    ".editorconfig",
    ".ds_store",
    "server.js",
    "server.cjs",
    "package.json",
    "package-lock.json",
    "openapi.yaml",
}
# Solo demo en localhost; el README pide no publicarlos.
EXCLUDED_PATHS = {
    "js/mocks/",
    "css/demo.css",
}

CONTENT_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".txt": "text/plain; charset=utf-8",
    ".xml": "application/xml",
}

IMAGE_EXT = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico"}
FONT_EXT = {".woff", ".woff2", ".ttf", ".otf"}
FAVICON_EXT = {".ico", ".webmanifest"}
CODE_EXT = {".css", ".js", ".mjs", ".json"}

HTML_CACHE = "public, no-cache"
CODE_CACHE = "public, max-age=300"
ASSET_CACHE = "public, max-age=86400"
DEFAULT_CACHE = "public, max-age=300"
HTML_TYPE = "text/html; charset=utf-8"


def is_credentials(name: str) -> bool:
    lowered = name.lower()
    return lowered == "gha-creds.json" or fnmatch.fnmatch(lowered, "gha-creds-*.json")


def is_readme(name: str) -> bool:
    lowered = name.lower()
    return lowered == "readme" or lowered.startswith("readme.")


def is_excluded_path(posix: str) -> bool:
    lowered = posix.lower()
    for excluded in EXCLUDED_PATHS:
        item = excluded.lower()
        if item.endswith("/"):
            if lowered == item[:-1] or lowered.startswith(item):
                return True
        elif lowered == item:
            return True
    return False


def is_excluded(rel: Path) -> bool:
    if any(part in EXCLUDED_DIRS or part == ".git" for part in rel.parts):
        return True
    if is_excluded_path(rel.as_posix()):
        return True
    name = rel.name
    if is_credentials(name) or is_readme(name) or name.lower().endswith(".md"):
        return True
    if len(rel.parts) == 1 and name.lower() in EXCLUDED_ROOT_FILES:
        return True
    return False


def looks_like_html(raw: bytes) -> bool:
    if raw.startswith(b"\xef\xbb\xbf"):
        raw = raw[3:]
    head = raw[:1024].lstrip().lower()
    if head.startswith(b"<!doctype html") or head.startswith(b"<html"):
        return True
    if head.startswith(b"<!--"):
        end = head.find(b"-->")
        if end != -1:
            rest = head[end + 3 :].lstrip()
            return rest.startswith(b"<!doctype html") or rest.startswith(b"<html")
    return False


def is_html_file(path: Path) -> bool:
    ext = path.suffix.lower()
    if ext in {".html", ".htm"}:
        return True
    if ext:
        return False
    try:
        raw = path.read_bytes()[:1024]
    except OSError:
        return False
    return looks_like_html(raw)


def content_type_for(path: Path) -> str:
    if is_html_file(path):
        return HTML_TYPE
    return CONTENT_TYPES.get(path.suffix.lower(), "application/octet-stream")


def cache_control_for(path: Path) -> str:
    if is_html_file(path):
        return HTML_CACHE
    ext = path.suffix.lower()
    if ext in CODE_EXT:
        return CODE_CACHE
    if ext in IMAGE_EXT or ext in FONT_EXT or ext in FAVICON_EXT or "favicon" in path.parts:
        return ASSET_CACHE
    return DEFAULT_CACHE


def iter_site_files(source: Path) -> list[tuple[Path, Path]]:
    """Devuelve (ruta absoluta, ruta relativa posix) de los archivos publicables."""
    root = source.resolve()
    found: list[tuple[Path, Path]] = []
    for dirpath, dirnames, filenames in os.walk(root, followlinks=False):
        dirnames[:] = sorted(d for d in dirnames if d not in EXCLUDED_DIRS and d != ".git")
        for name in sorted(filenames):
            path = Path(dirpath) / name
            if path.is_symlink() or not path.is_file():
                continue
            try:
                resolved = path.resolve()
            except OSError:
                continue
            if root != resolved and root not in resolved.parents:
                continue
            rel = path.relative_to(root)
            if is_excluded(rel):
                continue
            found.append((path, Path(rel.as_posix())))
    return found


def stage_site(source: Path, stage: Path) -> list[Path]:
    """Copia solo archivos del sitio. Falla si una credencial llegara a entrar."""
    relative_paths: list[Path] = []
    for src, rel in iter_site_files(source):
        if is_excluded(rel) or is_credentials(rel.name):
            raise SystemExit(f"Rechazado antes de publicar: {rel.as_posix()}")
        dest = stage / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)
        relative_paths.append(rel)
    for staged in stage.rglob("*"):
        if not staged.is_file():
            continue
        rel = staged.relative_to(stage)
        if is_excluded(rel) or is_credentials(rel.name):
            raise SystemExit(f"El directorio de subida contiene un archivo prohibido: {rel.as_posix()}")
    return relative_paths


def credentials_inside_source(source: Path) -> None:
    """Aborta si el archivo de credenciales vive dentro de la carpeta del sitio."""
    src = source.resolve()
    for key in ("GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_GHA_CREDS_PATH", "CLOUDSDK_AUTH_CREDENTIAL_FILE_OVERRIDE"):
        raw = os.environ.get(key, "").strip()
        if not raw:
            continue
        cred = Path(raw).resolve()
        if cred == src or src in cred.parents:
            raise SystemExit(f"{key} apunta dentro del directorio del sitio: {cred}")


def run_gcloud(args: list[str], dry_run: bool, capture: bool = False) -> str:
    cmd = ["gcloud", *args]
    print("+", " ".join(shlex.quote(part) for part in cmd), flush=True)
    if dry_run:
        return ""
    try:
        proc = subprocess.run(cmd, check=False, text=True, capture_output=capture)
    except FileNotFoundError:
        raise SystemExit("No se encontró gcloud. El workflow lo instala con setup-gcloud.") from None
    if proc.returncode != 0:
        if capture and proc.stdout:
            print(proc.stdout, end="", file=sys.stderr)
        if capture and proc.stderr:
            print(proc.stderr, end="", file=sys.stderr)
        raise SystemExit(proc.returncode)
    if capture and proc.stderr:
        print(proc.stderr, end="", file=sys.stderr)
    return proc.stdout if capture else ""


def upload_file(local: Path, bucket: str, object_name: str, dry_run: bool) -> None:
    if is_credentials(Path(object_name).name) or is_excluded(Path(object_name)):
        raise SystemExit(f"Rechazado antes de subir: {object_name}")
    content_type = content_type_for(local)
    cache_control = cache_control_for(local)
    destination = f"gs://{bucket}/{object_name}"
    print(f"{object_name}  {content_type}  {cache_control}")
    run_gcloud(
        [
            "storage",
            "cp",
            "--quiet",
            f"--content-type={content_type}",
            f"--cache-control={cache_control}",
            str(local),
            destination,
        ],
        dry_run=dry_run,
    )


def list_remote_objects(bucket: str) -> set[str]:
    cmd = ["gcloud", "storage", "ls", "--recursive", f"gs://{bucket}"]
    print("+", " ".join(shlex.quote(part) for part in cmd), flush=True)
    try:
        proc = subprocess.run(cmd, check=False, text=True, capture_output=True)
    except FileNotFoundError:
        raise SystemExit("No se encontró gcloud. El workflow lo instala con setup-gcloud.") from None
    if proc.returncode != 0:
        stderr = proc.stderr or ""
        if "matched no objects" in stderr and not proc.stdout.strip():
            return set()
        if proc.stdout:
            print(proc.stdout, end="", file=sys.stderr)
        if proc.stderr:
            print(proc.stderr, end="", file=sys.stderr)
        raise SystemExit(proc.returncode)
    prefix = f"gs://{bucket}/"
    names: set[str] = set()
    for line in proc.stdout.splitlines():
        item = line.strip()
        if not item.startswith(prefix) or item.endswith(":"):
            continue
        name = item[len(prefix) :]
        if name and not name.endswith("/"):
            names.add(name)
    return names


def delete_objects(bucket: str, names: list[str], dry_run: bool) -> None:
    chunk: list[str] = []
    for name in names:
        chunk.append(f"gs://{bucket}/{name}")
        if len(chunk) == 50:
            run_gcloud(["storage", "rm", "--quiet", *chunk], dry_run=dry_run)
            chunk = []
    if chunk:
        run_gcloud(["storage", "rm", "--quiet", *chunk], dry_run=dry_run)


def deploy(source: Path, bucket: str, delete: bool, dry_run: bool) -> list[str]:
    if not source.is_dir():
        raise SystemExit(f"No existe el directorio del sitio: {source}")
    credentials_inside_source(source)
    with tempfile.TemporaryDirectory(prefix="skrat-connect-") as tmp:
        stage = Path(tmp)
        relative_paths = stage_site(source, stage)
        if not relative_paths:
            print("No hay archivos del sitio para subir; no se llama a gcloud y no se modifica el bucket.")
            return []
        published = [rel.as_posix() for rel in relative_paths]
        if any(is_credentials(Path(name).name) for name in published):
            raise SystemExit("La lista de subida contiene credenciales; se aborta sin tocar el bucket.")
        print(f"Bucket: gs://{bucket}")
        print(f"Archivos: {len(published)}")
        print(f"Borrar objetos que no están en el sitio: {'sí' if delete else 'no'}")
        for rel in relative_paths:
            upload_file(stage / rel, bucket, rel.as_posix(), dry_run=dry_run)
        if delete and not dry_run:
            remote = list_remote_objects(bucket)
            extra = sorted(remote - set(published))
            creds_remote = sorted(name for name in remote if is_credentials(Path(name).name))
            # Las credenciales se borran aunque el resto del espejo estuviera desactivado.
            to_delete = sorted(set(extra) | set(creds_remote))
            if not to_delete:
                print("No hay objetos remotos fuera del sitio.")
            else:
                print(f"Borrando {len(to_delete)} objeto(s) que no forman parte del sitio.")
                delete_objects(bucket, to_delete, dry_run=dry_run)
        elif delete:
            print("Dry-run: no se listan ni se borran objetos remotos.")
        else:
            print("Los objetos del bucket que no están en el sitio se conservan.")
        return published


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Publica el front de Connect en Cloud Storage.")
    parser.add_argument("--source", default=os.environ.get("SOURCE", "."), help="Directorio del sitio.")
    parser.add_argument("--bucket", default=os.environ.get("BUCKET", "skratme-connect-prod"))
    parser.add_argument(
        "--keep-extra",
        action="store_true",
        help="No borra objetos del bucket que no estén en el sitio. Por defecto el bucket queda como espejo.",
    )
    parser.add_argument("--dry-run", action="store_true", help="Muestra el plan sin llamar a gcloud.")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> None:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    bucket = args.bucket.removeprefix("gs://").strip("/")
    if not bucket:
        raise SystemExit("Falta el bucket.")
    deploy(
        source=Path(args.source),
        bucket=bucket,
        delete=not args.keep_extra,
        dry_run=args.dry_run,
    )


if __name__ == "__main__":
    main()
