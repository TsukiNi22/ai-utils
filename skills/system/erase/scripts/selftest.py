#!/usr/bin/env python3
"""
Self test of erase.py, for real, in a temporary folder (a fake home under ~/.cache, never the real one).

Usage:
    selftest.py [--keep] [--no-ext4]

- builds a fake home: targets (a file, a folder with a sparse file and a link, a NOCOW file on btrfs), a hard link
  elsewhere, and the traces they leave (trash, thumbnail, recent files, editor swap / undo, VS Code history, zsh history,
  a Claude Code transcript with its file-history backups, the running conversation, a git repository);
- checks the plan (traces, warnings, refusals), a wrong code (exit 3), the run (exit 0): the targets, their copies and
  their traces gone, the unrelated files kept, the edited files still valid, no byte of the contents left in any file;
- a symbolic link removes the link only, memory --max-mb 32 works;
- an ext4 image mounted with fuse2fs (when mkfs.ext4 and fuse2fs exist): a file erased and the free space filled, then
  the raw image read: neither the erased file nor a file deleted before without erase is left in it.
Exit: 0 every check passed, 1 a check failed.
"""

import argparse
import fcntl
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import urllib.parse
import xml.etree.ElementTree as ElementTree
import zlib
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "erase.py"
FS_IOC_GETFLAGS = 0x80086601
FS_IOC_SETFLAGS = 0x40086602
FS_NOCOW_FL = 0x00800000
FAILED: list[str] = []

# =========================
# Tools
# =========================
def check(ok: bool, label: str) -> None:
    print(f"{'ok  ' if ok else 'FAIL'} {label}")
    if not ok:
        FAILED.append(label)

def erase(env: dict, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True, env=env, timeout=600)

def write(path: Path, data: bytes | str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data.encode() if isinstance(data, str) else data)
    return path

def png(uri: str) -> bytes:
    """A 1x1 PNG thumbnail with its Thumb::URI."""
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    header = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"tEXt", b"Thumb::URI\0" + uri.encode())
            + chunk(b"IDAT", zlib.compress(b"\0\0\0\0")) + chunk(b"IEND", b""))

def uri(path: Path) -> str:
    return "file://" + urllib.parse.quote(str(path))

def nocow(folder: Path) -> bool:
    fd = os.open(folder, os.O_RDONLY)
    try:
        flags = struct.unpack("i", fcntl.ioctl(fd, FS_IOC_GETFLAGS, bytes(8))[:4])[0]
        fcntl.ioctl(fd, FS_IOC_SETFLAGS, struct.pack("q", flags | FS_NOCOW_FL))
        return True
    except OSError:
        return False
    finally:
        os.close(fd)

def files_holding(root: Path, patterns: list[bytes]) -> list[str]:
    found = []
    for folder, _, names in os.walk(root):
        for name in names:
            path = Path(folder, name)
            try:
                data = path.read_bytes()
            except OSError:
                continue
            found += [f"{path.relative_to(root)}" for pattern in patterns if pattern in data]
    return found

def git(repo: Path, *args: str) -> str:
    command = ["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-C", str(repo), *args]
    return subprocess.run(command, capture_output=True, text=True, check=True).stdout.strip()

# =========================
# Fake home
# =========================
def build(home: Path, patterns: dict[str, bytes]) -> dict[str, Path]:
    paths = {}
    paths["secret"] = write(home / "docs/secret.txt", patterns["A"] * 64)
    paths["keep"] = write(home / "docs/keep.txt", "unrelated\n")
    paths["proj"] = home / "proj"
    write(home / "proj/a.txt", patterns["B"] * 16)
    write(home / "proj/sub/b.bin", patterns["B"] * 300)
    sparse = home / "proj/sparse.bin"
    with open(sparse, "wb") as stream:
        stream.write(patterns["C"] * 8)
        stream.seek(1024 * 1024)
        stream.write(patterns["C"] * 8)
        stream.truncate(2 * 1024 * 1024)
    os.symlink("../docs/keep.txt", home / "proj/link")
    paths["hardlink"] = home / "other/secret-link.txt"
    paths["hardlink"].parent.mkdir(parents=True)
    os.link(paths["secret"], paths["hardlink"])
    paths["lnk"] = home / "lnk"
    os.symlink("docs/keep.txt", paths["lnk"])
    if nocow(write(home / "nocow/.keep", "").parent):
        (home / "nocow/.keep").unlink()
        paths["nocow"] = write(home / "nocow/f.bin", patterns["F"] * 4096)
    trash = home / ".local/share/Trash"
    write(trash / "files/secret.txt", patterns["A"])
    write(trash / "info/secret.txt.trashinfo", f"[Trash Info]\nPath={urllib.parse.quote(str(paths['secret']))}\nDeletionDate=2026-01-01T00:00:00\n")
    write(trash / "files/other.txt", "kept in the trash\n")
    write(trash / "info/other.txt.trashinfo", f"[Trash Info]\nPath={urllib.parse.quote(str(home / 'other.txt'))}\nDeletionDate=2026-01-01T00:00:00\n")
    paths["thumb"] = write(home / ".cache/thumbnails/normal/aaaa.png", png(uri(paths["secret"])))
    paths["thumb_keep"] = write(home / ".cache/thumbnails/normal/bbbb.png", png(uri(paths["keep"])))
    bookmark = '  <bookmark href="{}" added="2026-01-01T00:00:00Z" modified="2026-01-01T00:00:00Z" visited="2026-01-01T00:00:00Z">\n    <info/>\n  </bookmark>\n'
    paths["xbel"] = write(home / ".local/share/recently-used.xbel", '<?xml version="1.0" encoding="UTF-8"?>\n<xbel version="1.0">\n'
                          + bookmark.format(uri(paths["secret"])) + bookmark.format(uri(paths["keep"])) + "</xbel>\n")
    paths["swp"] = write(home / "docs/.secret.txt.swp", patterns["A"])
    paths["undo"] = write(home / ".local/state/nvim/undo" / str(paths["secret"]).replace("/", "%"), patterns["A"])
    write(home / ".config/Code/User/History/abc123/entries.json", json.dumps({"version": 1, "resource": uri(paths["secret"]), "entries": []}))
    paths["code"] = write(home / ".config/Code/User/History/abc123/x1.txt", patterns["A"]).parent
    paths["zsh"] = write(home / ".zsh_history", f": 1:0;cat {paths['secret']}\n: 2:0;ls\n: 3:0;cd {paths['proj']}/sub\n")
    project = home / ".claude/projects/-fake"
    snapshot = {"type": "file-history-snapshot", "snapshot": {"trackedFileBackups": {
        "secret.txt": {"backupFileName": "deadbeef@v1", "version": 1}, "keep.txt": {"backupFileName": "cafe@v1", "version": 1}}}}
    lines = [{"type": "user", "cwd": str(home / "docs"), "message": f"open {paths['secret']} please"}, snapshot,
             {"type": "assistant", "message": "nothing about it"}]
    paths["transcript"] = write(project / "old-sess.jsonl", "".join(json.dumps(line) + "\n" for line in lines))
    old = time.time() - 86400
    os.utime(paths["transcript"], (old, old))
    history = home / ".claude/file-history/old-sess"
    write(history / "deadbeef@v1", patterns["A"])
    write(history / "deadbeef@v2", patterns["A"])
    paths["backup_keep"] = write(history / "cafe@v1", "unrelated\n")
    paths["running"] = write(project / "sess-now.jsonl", json.dumps({"message": f"erase {paths['secret']}"}) + "\n")
    repo = home / "repo"
    repo.mkdir()
    git(repo, "init", "-q")
    write(repo / "c.txt", patterns["G"])
    git(repo, "add", "c.txt")
    git(repo, "commit", "-q", "-m", "c")
    write(repo / "d.txt", patterns["H"])
    git(repo, "add", "d.txt")
    paths["repo"] = repo
    paths["blob_d"] = Path(git(repo, "hash-object", "d.txt"))
    return paths

# =========================
# Checks
# =========================
def test_home(base: Path, env: dict) -> None:
    home = base / "home"
    patterns = {key: f"<{key}{os.urandom(12).hex()}>".encode() for key in "ABCFGH"}
    paths = build(home, patterns)
    targets = [str(paths["secret"]), str(paths["proj"]), str(paths["repo"] / "c.txt"), str(paths["repo"] / "d.txt")]
    targets += [str(paths["nocow"])] if "nocow" in paths else []
    done = erase(env, "plan", *targets, "--home", str(home), "--json")
    check(done.returncode == 0, f"plan exits 0 ({done.stderr.strip()[-200:]})")
    plan = json.loads(done.stdout or "{}")
    kinds = {(trace["kind"], trace["action"]) for trace in plan.get("traces", [])}
    for expected in [("trash", "erase"), ("thumbnails", "erase"), ("recent", "xbel"), ("editor", "erase"), ("history", "lines"),
                     ("file-history", "erase"), ("claude", "redact"), ("claude", "later"), ("git", "report"), ("git-index", "git-rm"),
                     ("git-object", "git-object")]:
        check(expected in kinds, f"plan finds the trace {expected[0]} / {expected[1]}")
    check(any("hard link" in warning for warning in plan.get("warnings", [])), "plan warns of the other hard link name")
    check(not any(trace["path"] == str(paths["running"]) and trace["action"] != "later" for trace in plan.get("traces", [])),
          "the running conversation is only listed for later")
    if "nocow" in paths:
        hows = {how for group in plan.get("filesystems", []) for how in group["how"]}
        check("in place" in hows, "a NOCOW file is overwritten in place")
    for refused in ["/", str(home), str(paths["running"])]:
        check(erase(env, "plan", refused, "--home", str(home)).returncode == 2, f"plan refuses {refused.replace(str(home), '~')}")
    check(erase(env, "run", *targets, "--home", str(home), "--confirm", "00000000").returncode == 3, "a wrong code does nothing (exit 3)")
    check(paths["secret"].exists(), "the target is still there after a wrong code")
    done = erase(env, "run", *targets, "--home", str(home), "--confirm", plan.get("code", ""))
    print("\n".join(f"     {line}" for line in done.stdout.splitlines()))
    check(done.returncode == 0, f"run exits 0 ({done.stderr.strip()[-300:]})")
    gone = ["secret", "proj", "hardlink", "thumb", "swp", "undo", "code"] + (["nocow"] if "nocow" in paths else [])
    for key in gone:
        check(not os.path.lexists(paths[key]), f"gone: {key}")
    check(not (home / "repo/c.txt").exists() and not (home / "repo/d.txt").exists(), "gone: the files of the repository")
    check(not list((home / ".local/share/Trash/info").glob("secret*")), "gone: the trash record")
    check(not list((home / ".claude/file-history/old-sess").glob("deadbeef@*")), "gone: the Claude Code file-history backups")
    for key in ["keep", "thumb_keep", "backup_keep", "lnk"]:
        check(os.path.lexists(paths[key]), f"kept: {key}")
    check((home / ".local/share/Trash/files/other.txt").exists(), "kept: another file of the trash")
    try:
        bookmarks = ElementTree.parse(paths["xbel"]).getroot().findall("bookmark")
        check(len(bookmarks) == 1 and "keep.txt" in bookmarks[0].get("href", ""), "recent files: valid XML, the other entry kept")
    except ElementTree.ParseError as error:
        check(False, f"recent files: valid XML ({error})")
    check(paths["zsh"].read_text().splitlines() == [": 2:0;ls"], "zsh history: only the unrelated line left")
    try:
        lines = [json.loads(line) for line in paths["transcript"].read_text().splitlines()]
        check(len(lines) == 3 and str(paths["secret"]) not in paths["transcript"].read_text(), "old transcript: valid JSON lines, the path gone")
    except ValueError as error:
        check(False, f"old transcript: valid JSON lines ({error})")
    check(str(paths["secret"]) in paths["running"].read_text(), "the running conversation is untouched")
    blob = str(paths["blob_d"])
    check(subprocess.run(["git", "-C", str(paths["repo"]), "cat-file", "-e", blob], capture_output=True).returncode != 0,
          "git: the object of the staged file is gone")
    check(subprocess.run(["git", "-C", str(paths["repo"]), "fsck", "--no-dangling"], capture_output=True).returncode == 0, "git: fsck clean")
    check(git(paths["repo"], "ls-files") == "c.txt", "git: the committed file stays in the history (reported), the staged one left the index")
    left = files_holding(home, [patterns[key] for key in "ABCF"])
    check(not left, f"no byte of the contents left in any file of the home {left[:5]}")
    done = erase(env, "plan", str(paths["lnk"]), "--home", str(home), "--json")
    code = json.loads(done.stdout or "{}").get("code", "")
    erase(env, "run", str(paths["lnk"]), "--home", str(home), "--confirm", code)
    check(not os.path.lexists(paths["lnk"]) and paths["keep"].exists(), "a symbolic link: the link removed, its target kept")
    done = erase(env, "memory", "--max-mb", "32", "--margin", "512")
    check(done.returncode == 0 and "free RAM zeroed" in done.stdout, "memory --max-mb 32")

def test_text(base: Path, env: dict) -> None:
    home = base / "home"
    secret = f"token-{os.urandom(16).hex()}"
    notes = write(home / "notes/todo.md", f"# todo\nthe key is {secret} for now\nother line\n")
    history = write(home / ".bash_history", f"export KEY={secret}\nls\n")
    done = subprocess.run([sys.executable, str(SCRIPT), "plan", "--text-stdin", "--search", str(home / "notes"), "--home", str(home), "--json"],
                          input=secret, capture_output=True, text=True, env=env, timeout=600)
    plan = json.loads(done.stdout or "{}")
    check(secret not in done.stdout, "text: never printed by the plan")
    check({trace["path"] for trace in plan.get("traces", [])} >= {str(notes), str(history)}, "text: found in the history and the searched folder")
    saved = plan.get("saved_text", "")
    done = erase(env, "run", "--search", str(home / "notes"), "--home", str(home), "--confirm", plan.get("code", ""))
    check(done.returncode == 0 and secret not in done.stdout, f"text: run exits 0 from the saved plan ({done.stdout.strip()[-200:]})")
    check(secret not in notes.read_text() and "other line" in notes.read_text(), "text: replaced in the notes, the rest kept")
    check(history.read_text() == "ls\n", "text: its line removed from the history")
    check(not saved or not os.path.exists(saved), "text: the saved copy of the plan erased")

def test_ext4(base: Path, env: dict) -> None:
    tools = [shutil.which(name) or "" for name in ("mkfs.ext4", "fuse2fs", "fusermount3")]
    if not all(tools):
        print("skip ext4 image: mkfs.ext4, fuse2fs or fusermount3 missing")
        return
    image, point = base / "ext4.img", base / "home/mnt"
    point.mkdir(parents=True, exist_ok=True)
    with open(image, "wb") as stream:
        stream.truncate(48 * 1024 * 1024)
    owner = f"root_owner={os.getuid()}:{os.getgid()}"
    subprocess.run([tools[0], "-q", "-F", "-E", owner, str(image)], check=True, capture_output=True)
    mounted = subprocess.run([tools[1], str(image), str(point), "-o", "rw"], capture_output=True, text=True)
    if mounted.returncode != 0:
        print(f"skip ext4 image: fuse2fs could not mount it ({mounted.stderr.strip()[:120]})")
        return
    pattern_d, pattern_e = (f"<{key}{os.urandom(12).hex()}>".encode() for key in "DE")
    try:
        write(point / "erased-target.bin", pattern_d * 20000)
        write(point / "deleted.bin", pattern_e * 20000)
        os.sync()
        (point / "deleted.bin").unlink()
        done = erase(env, "plan", str(point / "erased-target.bin"), "--home", str(base / "home"), "--json")
        plan = json.loads(done.stdout or "{}")
        check(done.returncode == 0, "ext4: plan exits 0")
        done = erase(env, "run", str(point / "erased-target.bin"), "--home", str(base / "home"), "--confirm", plan.get("code", ""))
        check(done.returncode == 0 and not (point / "erased-target.bin").exists(), "ext4: run erases the file")
        done = erase(env, "free", str(point), "--reserve", "0")
        print("\n".join(f"     {line}" for line in done.stdout.splitlines()))
        check(done.returncode == 0 and "filled with zeros" in done.stdout, "ext4: free fills the free space")
    finally:
        subprocess.run([tools[2], "-u", str(point)], capture_output=True)
        time.sleep(0.5)
    raw = image.read_bytes()
    check(pattern_d not in raw, "ext4 image: no byte of the erased file left on the disk")
    check(pattern_e not in raw, "ext4 image: no byte of the file deleted before without erase left (free space wiped)")
    check(b"erased-target.bin" not in raw, "ext4 image: the name of the erased file is not left in its folder")

def main() -> int:
    parser = argparse.ArgumentParser(description="Self test of erase.py in a temporary fake home.")
    parser.add_argument("--keep", action="store_true", help="keep the temporary folder")
    parser.add_argument("--no-ext4", action="store_true", help="skip the ext4 image test")
    args = parser.parse_args()
    cache = Path.home() / ".cache"
    cache.mkdir(exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="erase-selftest-", dir=cache))
    (base / "run").mkdir(mode=0o700) # its own XDG_RUNTIME_DIR (where a plan keeps its text): set or not on the machine (CI)
    env = {**os.environ, "HOME": str(base / "home"), "CLAUDE_CODE_SESSION_ID": "sess-now", "WAYLAND_DISPLAY": "",
           "GIT_CONFIG_NOSYSTEM": "1", "XDG_RUNTIME_DIR": str(base / "run")}
    env.pop("CLAUDE_JOB_DIR", None)
    try:
        test_home(base, env)
        test_text(base, env)
        if not args.no_ext4:
            test_ext4(base, env)
    finally:
        if args.keep:
            print(f"kept: {base}")
        else:
            if shutil.which("fusermount3"): # the ext4 image of test_ext4, when it was mounted
                subprocess.run(["fusermount3", "-u", str(base / "home/mnt")], capture_output=True)
            shutil.rmtree(base, ignore_errors=True)
    print(f"{'all checks passed' if not FAILED else f'{len(FAILED)} check(s) failed'}")
    return 1 if FAILED else 0

if __name__ == "__main__":
    sys.exit(main())
