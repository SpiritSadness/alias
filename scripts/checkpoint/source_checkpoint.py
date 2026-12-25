#!/usr/bin/env python3
"""Private source-only checkpoints for committed milestones. No network or credentials."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tempfile
import zipfile

SCHEMA = 1
MAX_BYTES = 250 * 1024 * 1024
MAX_FILES = 10000
OID = re.compile(r"[0-9a-f]{40}\Z")
SHA256 = re.compile(r"[0-9a-f]{64}\Z")
FORBIDDEN_DIR = {".git", "node_modules", "dist", "build", ".gradle", "__pycache__", "verified-release", "secrets"}
FORBIDDEN_EXT = {".apk", ".aab", ".jks", ".keystore", ".p12", ".pfx", ".key", ".pem"}
SECRET = re.compile(rb"-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{35,}\b|\bsk-(?:proj-)?[A-Za-z0-9_-]{35,}\b")
FIXED_TIME = (1980, 1, 1, 0, 0, 0)

def git(repo, *args, data=None):
    return subprocess.run(["git", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-C", str(repo), *args], input=data, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, check=True).stdout

def sha(data):
    return hashlib.sha256(data).hexdigest()

def file_sha(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def git_oid(kind, contents):
    return hashlib.sha1(f"{kind} {len(contents)}\0".encode() + contents).hexdigest()

def require(condition, reason):
    if not condition:
        raise ValueError(reason)

def check_path(name):
    parts = PurePosixPath(name).parts
    require(bool(parts) and not name.startswith("/") and "\\" not in name
            and PurePosixPath(name).as_posix() == name
            and not any(p in {".", ".."} or any(ord(c) < 32 for c in p) for p in parts), "unsafe path")
    for p in parts:
        lower = p.lower()
        require(lower not in FORBIDDEN_DIR and lower not in {"local.properties", ".npmrc", ".netrc", "id_rsa", "id_ed25519"}
                and not (lower == ".env" or lower.startswith(".env."))
                and Path(lower).suffix not in FORBIDDEN_EXT
                and not (lower.startswith("igrolampa-source-") and lower.endswith(".zip")), "excluded secret/build path: " + name)
    return name

def check_blob(contents, name):
    require(not SECRET.search(contents), f"possible private credential in {name}; do not archive without resolving")

def write_entry(out, name, data):
    entry = zipfile.ZipInfo(name, FIXED_TIME)
    entry.create_system = 3
    entry.external_attr = (0o100644 << 16)
    entry.compress_type = zipfile.ZIP_DEFLATED
    out.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=4)

def tree_entries(repo, commit):
    raw = git(repo, "ls-tree", "-r", "-z", "--full-tree", commit)
    rows = []
    for item in raw.split(b"\0"):
        if not item:
            continue
        meta, name = item.split(b"\t", 1)
        mode, kind, oid = meta.decode().split()
        filename = check_path(name.decode("utf-8", "strict"))
        require(kind == "blob" and mode in {"100644", "100755"} and OID.fullmatch(oid),
                "only regular tracked Git files can be checkpointed: " + filename)
        rows.append((filename, mode, oid))
    require(0 < len(rows) <= MAX_FILES, "unsupported source count")
    require(len({n for n, _, _ in rows}) == len(rows), "duplicate source paths")
    return rows

def verify_archive(path, wanted_sha, wanted_commit, wanted_tree, extract=None):
    require(SHA256.fullmatch(wanted_sha) and OID.fullmatch(wanted_commit) and OID.fullmatch(wanted_tree), "bad expected identities")
    require(file_sha(path) == wanted_sha, "archive SHA256 mismatch")
    with zipfile.ZipFile(path) as src:
        items = src.infolist()
        names = [e.filename for e in items]
        require(len(names) <= MAX_FILES + 2 and len(names) == len(set(names)) and not any(e.is_dir() for e in items), "unexpected/duplicate archive members")
        require(sum(e.file_size for e in items) <= MAX_BYTES, "checkpoint too large")
        meta = json.loads(src.read("manifest.json"))
        require(meta.get("schema") == SCHEMA and meta.get("commit") == wanted_commit and meta.get("tree") == wanted_tree, "manifest identity mismatch")
        raw_commit = src.read("commit.object")
        require(git_oid("commit", raw_commit) == wanted_commit
                and raw_commit.split(b"\n", 1)[0] == ("tree " + wanted_tree).encode(), "raw commit identity mismatch")
        rows = meta.get("files", [])
        require(0 < len(rows) <= MAX_FILES, "invalid manifest file list")
        expected = {"manifest.json", "commit.object"}
        seen = set()
        for row in rows:
            name = check_path(row["path"])
            require(name not in seen and row["mode"] in {"100644", "100755"} and OID.fullmatch(row["blob"]), "invalid manifest row")
            seen.add(name)
            member = "source/" + name
            expected.add(member)
            content = src.read(member)
            require(len(content) == row["bytes"] and sha(content) == row["sha256"]
                    and git_oid("blob", content) == row["blob"], "source hash mismatch: " + name)
            check_blob(content, name)
            if extract:
                extract(row, content)
        require(set(names) == expected, "foreign archive members")
        require(sum(row["bytes"] for row in rows) == meta["total_source_bytes"], "source total mismatch")
    return meta, raw_commit

def print_receipt(path, meta, digest, reused=False):
    print(json.dumps({"archive": str(path.resolve()), "archive_bytes": path.stat().st_size,
                      "archive_sha256": digest, "commit": meta["commit"], "tree": meta["tree"],
                      "files": len(meta["files"]), "source_bytes": meta["total_source_bytes"],
                      "reused": reused}, ensure_ascii=False, sort_keys=True))

def create(repo, folder):
    repo, folder = Path(repo).resolve(), Path(folder).resolve()
    require(not git(repo, "status", "--porcelain", "--untracked-files=no").strip(), "commit the tracked source first")
    commit = git(repo, "rev-parse", "HEAD^{commit}").decode().strip()
    tree = git(repo, "rev-parse", "HEAD^{tree}").decode().strip()
    require(OID.fullmatch(commit) and OID.fullmatch(tree), "only SHA-1 Git repositories supported")
    rows = tree_entries(repo, commit)
    raw_commit = git(repo, "cat-file", "commit", commit)
    require(git_oid("commit", raw_commit) == commit, "commit object mismatch")
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f"igrolampa-source-{commit}.zip"
    # Same commit gets one archive. Independently validate existing bytes; never overwrite.
    if target.exists():
        digest = file_sha(target)
        meta, _ = verify_archive(target, digest, commit, tree)
        require([(r["path"],r["mode"],r["blob"]) for r in meta["files"]] == rows, "existing checkpoint does not match local tree")
        print_receipt(target, meta, digest, True)
        return
    sizes = git(repo, "cat-file", "--batch-check=%(objectsize)", data=("".join(oid + "\n" for _, _, oid in rows)).encode())
    source_size = sum(int(n) for n in sizes.splitlines())
    require(source_size <= MAX_BYTES - 1024 * 1024, "checkpoint too large")
    require(shutil.disk_usage(folder).free >= source_size + 32 * 1024 * 1024, "insufficient disk space for checkpoint")
    fd, tempname = tempfile.mkstemp(prefix=".checkpoint-", suffix=".zip", dir=folder)
    os.close(fd)
    temp = Path(tempname)
    try:
        meta = {"schema": SCHEMA, "commit": commit, "tree": tree, "files": [], "total_source_bytes": 0}
        with zipfile.ZipFile(temp, "w") as out:
            write_entry(out, "commit.object", raw_commit)
            for name, mode, oid in rows:
                content = git(repo, "cat-file", "blob", oid)
                require(git_oid("blob", content) == oid, "Git blob identity mismatch")
                check_blob(content, name)
                meta["total_source_bytes"] += len(content)
                require(meta["total_source_bytes"] <= MAX_BYTES - 1024 * 1024, "checkpoint too large")
                meta["files"].append({"path": name, "mode": mode, "blob": oid, "bytes": len(content), "sha256": sha(content)})
                write_entry(out, "source/" + name, content)
            write_entry(out, "manifest.json", json.dumps(meta, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode())
        digest = file_sha(temp)
        verify_archive(temp, digest, commit, tree)
        # Exclusive name: another writer cannot clobber a checkpoint.
        with temp.open("rb") as stream:
            os.fsync(stream.fileno())
        os.link(temp, target)
        print_receipt(target, meta, digest)
    finally:
        temp.unlink(missing_ok=True)

def restore(archive, dest, digest, commit, tree):
    raw_dest = Path(dest).absolute()
    require(not raw_dest.exists() and not raw_dest.is_symlink(), "restore must use a new directory")
    dest = raw_dest.parent.resolve() / raw_dest.name
    require(dest.parent.is_dir(), "restore parent directory does not exist")
    require(file_sha(archive) == digest, "archive SHA256 mismatch")
    with zipfile.ZipFile(archive) as archive_input:
        size = sum(e.file_size for e in archive_input.infolist())
    require(size <= MAX_BYTES, "checkpoint too large")
    require(shutil.disk_usage(dest.parent).free >= size * 2 + 32 * 1024 * 1024, "insufficient disk space for restore")
    scratch = Path(tempfile.mkdtemp(prefix=".restore-", dir=dest.parent))
    try:
        git(scratch, "init", "--quiet", "--object-format=sha1", "--template=")
        git(scratch, "config", "core.filemode", "true")
        git(scratch, "config", "core.autocrlf", "false")
        index = []
        def extract(row, content):
            name = row["path"]
            p = scratch / name
            p.parent.mkdir(parents=True, exist_ok=True)
            with p.open("xb") as stream:
                stream.write(content)
            p.chmod(0o755 if row["mode"] == "100755" else 0o644)
            actual = git(scratch, "hash-object", "-t", "blob", "-w", "--stdin", data=content).decode().strip()
            require(actual == row["blob"], "restored blob mismatch")
            index.append(f"{row['mode']} {actual}\t{name}\0".encode())
        meta, raw_commit = verify_archive(archive, digest, commit, tree, extract)
        git(scratch, "update-index", "-z", "--index-info", data=b"".join(index))
        require(git(scratch, "write-tree").decode().strip() == tree, "restored tree mismatch")
        require(git(scratch, "hash-object", "-t", "commit", "-w", "--stdin", data=raw_commit).decode().strip() == commit, "restored commit mismatch")
        # No older history (or remote/config or credentials) is recovered; mark this exact commit as shallow.
        if any(line.startswith(b"parent ") for line in raw_commit.split(b"\n\n", 1)[0].splitlines()):
            (scratch / ".git" / "shallow").write_text(commit + "\n")
        git(scratch, "update-ref", "refs/heads/recovered", commit)
        git(scratch, "symbolic-ref", "HEAD", "refs/heads/recovered")
        require(git(scratch, "rev-parse", "HEAD").decode().strip() == commit and git(scratch, "rev-parse", "HEAD^{tree}").decode().strip() == tree, "HEAD readback mismatch")
        require(not git(scratch, "status", "--porcelain", "--untracked-files=no").strip(), "restored tracked working tree is not clean")
        git(scratch, "fsck", "--full", "--no-reflogs")
        require(not dest.exists(), "restore destination appeared during work")
        scratch.rename(dest)
        print(json.dumps({"restored": str(dest), "commit": commit, "tree": tree, "files": len(meta["files"]), "clean": True, "history": "shallow"}, ensure_ascii=False))
    finally:
        # Only the private temporary directory made by this invocation.
        if scratch.exists():
            shutil.rmtree(scratch)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    c = sub.add_parser("create"); c.add_argument("repo"); c.add_argument("output_directory")
    r = sub.add_parser("restore"); r.add_argument("archive"); r.add_argument("new_directory")
    r.add_argument("--sha256", required=True); r.add_argument("--commit", required=True); r.add_argument("--tree", required=True)
    args = parser.parse_args()
    if args.action == "create":
        create(args.repo, args.output_directory)
    else:
        restore(Path(args.archive), args.new_directory, args.sha256, args.commit, args.tree)

if __name__ == "__main__":
    main()
