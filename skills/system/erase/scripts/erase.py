#!/usr/bin/env python3
"""
Erase files, folders, a text, the free space, the RAM / swap or a whole device for good: every byte replaced by zeros
where it was, read back, the names wiped, then the copies and traces left elsewhere removed, so that no undelete tool,
raw read of the disk or scan of the free space finds them again.

Usage:
    erase.py plan [TARGET...] [--text-ask | --text-stdin | --text-file FILE] [--search DIR]... [--match-name]
                  [--follow] [--home DIR] [--json]
    erase.py run [TARGET...] --confirm CODE [the options of plan] [--traces default|all|none] [--with ID,...]
                 [--skip ID,...] [--free] [--fill] [--reserve MB] [--memory] [--swap] [--root] [--no-verify]
    erase.py free PATH [--fill] [--reserve MB] [--root]
    erase.py memory [--margin MB] [--max-mb MB] [--caches] [--swap] [--root]
    erase.py device DEV [--confirm CODE] [--sanitize] [--root]

- plan: changes nothing. The targets (files, folders, sizes); per filesystem how they are overwritten (in place, copy
  on write, RAM, remote) and what it guarantees on that disk (HDD, SSD, LUKS, USB flash); the warnings (other hard link
  names, processes that have them open, shared extents, immutable files); the traces found elsewhere (trash, thumbnails,
  recent files, editor swap / undo / backups, VS Code history, shell histories, Claude Code transcripts and file-history
  backups, xcluster data, git objects and history, cloud sync, backups, snapshots, search index, clipboard), each with
  an id and its action; the steps after (free space, memory, swap); the code that run needs.
- run: the targets checked again (another code = nothing done); each file overwritten with zeros over its data and the
  tail of its last block, synced, read back from the disk, truncated, its extended attributes wiped, its name replaced
  by zeros and removed, folders last; then the chosen traces; then --free (fstrim with --root, a zero fill with --fill
  or on a disk without TRIM) and --memory (free RAM zeroed; --root: caches dropped; --swap: swap emptied and zeroed).
- free: the free space of the filesystem of PATH wiped (what was deleted before without erase).
- memory: the free RAM zeroed (pages taken and given back, a margin kept), --caches / --swap as root.
- device: a whole block device not in use (USB stick, disk, partition) zeroed, discarded, read back (root).
Root steps run with sudo -A (SUDO_ASKPASS) with --root, else their commands are printed. Exit: 0 done, 1 something
failed, 2 refused or wrong usage, 3 the code does not match the targets any more.
"""

import argparse
import ctypes
import errno
import fcntl
import glob
import hashlib
import html
import json
import mmap
import os
import re
import shlex
import shutil
import stat
import struct
import subprocess
import sys
import time
import urllib.parse
from dataclasses import asdict, dataclass, field
from pathlib import Path

MB = 1024 * 1024
CHUNK = 4 * MB
FS_IOC_GETFLAGS = 0x80086601
FS_IOC_SETFLAGS = 0x40086602
FS_IOC_FIEMAP = 0xC020660B
FS_IMMUTABLE_FL = 0x10
FS_APPEND_FL = 0x20
FS_NOCOW_FL = 0x00800000
FIEMAP_FLAG_SYNC = 0x1
FIEMAP_LAST = 0x1
FIEMAP_INLINE = 0x200
FIEMAP_SHARED = 0x2000
MADV_POPULATE_WRITE = 23
RENAME_NOREPLACE = 1
FILLERS = "0123456789abcdefghijklmnopqrstuvwxyz"
IN_PLACE = {"ext2", "ext3", "ext4", "xfs", "vfat", "msdos", "exfat", "ntfs", "ntfs3", "fuseblk", "jfs", "reiserfs",
            "hfsplus", "udf", "minix", "fuse.fuse2fs", "fuse.ext2", "fuse.ext3", "fuse.ext4"}
COW = {"btrfs", "zfs", "bcachefs", "f2fs", "nilfs2"}
RAM = {"tmpfs", "ramfs"}
REMOTE = {"nfs", "nfs4", "cifs", "smb3", "smbfs", "9p", "virtiofs", "ceph", "afs", "davfs"}
JOURNALED = {"ext3", "ext4", "xfs", "ntfs", "ntfs3", "jfs", "reiserfs", "fuse.fuse2fs", "fuse.ext3", "fuse.ext4"}
SYSTEM = ("/bin", "/boot", "/dev", "/etc", "/lib", "/lib32", "/lib64", "/opt", "/proc", "/root", "/run", "/sbin", "/srv",
          "/sys", "/usr", "/var")
OPEN = ("/tmp", "/var/tmp", "/mnt", "/media", "/run/media", f"/run/user/{os.getuid()}")
SPEED = {"HDD": 120 * MB, "SSD": 500 * MB, "USB flash": 20 * MB}
HISTORIES = (".zsh_history", ".bash_history", ".histfile", ".python_history", ".lesshst", ".node_repl_history",
             ".sqlite_history", ".psql_history", ".mysql_history", ".local/share/fish/fish_history",
             ".local/state/zsh/history", ".local/share/zsh/history", ".claude/history.jsonl")
EDITOR_STATE = (".viminfo", ".local/state/nvim/shada/main.shada", ".local/share/nvim/shada/main.shada")
TRACE_FILES = (".claude.json", ".config/libreoffice/4/user/registrymodifications.xcu")
TRACE_DIRS = (".claude/projects", ".claude/todos", ".claude/debug", ".claude/paste-cache", ".claude/jobs",
              ".local/share/xcluster", ".local/share/claude-cluster", ".cache/clipboard-indicator@tudmotu.com",
              ".local/share/gpaste", ".local/share/pano@elhan.io")
WHOLE = ("/tool-results/", "/.claude/paste-cache/", "/.claude/debug/")
SIBLINGS = ("{}~", ".{}.swp", ".{}.swo", ".{}.swn", "#{}#", ".#{}", "{}.bak", "{}.orig", "{}.rej", ".~lock.{}#",
            "{}.kate-swp", ".{}.kate-swp", ".{}.un~")
SWAP_DIRS = (".local/state/nvim/swap", ".local/state/nvim/undo", ".local/state/nvim/backup", ".local/share/nvim/swap",
             ".vim/swap", ".vim/undo", ".vim/backup", ".vim/undodir", ".cache/vim/swap", ".cache/vim/undo")
EMACS_DIRS = (".emacs.d/backups", ".emacs.d/auto-save-list", ".config/emacs/backups", ".config/emacs/auto-save-list")
CODE_DIRS = (".config/Code", ".config/Code - OSS", ".config/VSCodium", ".config/Cursor",
             ".var/app/com.visualstudio.code/config/Code")
SYNC_MARKERS = {".stfolder": "Syncthing", ".dropbox": "Dropbox", ".dropbox.cache": "Dropbox",
                ".nextcloudsync.log": "Nextcloud", ".owncloudsync.log": "ownCloud", ".insync": "Insync"}
BACKUPS = {".cache/deja-dup": "Déjà Dup", ".config/borg": "Borg", ".cache/borg": "Borg", ".cache/restic": "restic",
           ".config/kopia": "Kopia", ".local/share/backintime": "Back In Time",
           ".var/app/org.gnome.World.PikaBackup": "Pika Backup", "/etc/timeshift/timeshift.json": "Timeshift"}
SNAPSHOTS = ("/.snapshots", "/home/.snapshots", "/timeshift-btrfs/snapshots", "/etc/snapper/configs")
XBEL = re.compile(rb'[ \t]*<bookmark\b[^>]*?\bhref="([^"]*)".*?</bookmark>[ \t]*\r?\n?', re.S)
ORDER = {"git-rm": 0, "erase": 1, "git-object": 1, "redact": 2, "lines": 2, "xbel": 2, "sizes": 2, "index": 3, "clear": 4}

# =========================
# Tools
# =========================
def run(command: list[str], timeout: float = 300, stdin: str | None = None) -> subprocess.CompletedProcess:
    """A command without a shell, in the C locale; a missing tool or a failure gives a non-zero code, never raises."""
    if not shutil.which(command[0]):
        return subprocess.CompletedProcess(command, 127, "", f"{command[0]}: not installed")
    try:
        return subprocess.run(command, capture_output=True, text=True, errors="surrogateescape", timeout=timeout,
                              input=stdin if stdin is not None else "", env={**os.environ, "LC_ALL": "C.UTF-8"})
    except (OSError, subprocess.SubprocessError) as error:
        return subprocess.CompletedProcess(command, 1, "", str(error))

def human(size: float) -> str:
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if abs(size) < 1024 or unit == "TB":
            return f"{size:.0f} {unit}" if unit == "B" else f"{size:.1f} {unit}"
        size /= 1024
    return ""

def short(path: str, home: str) -> str:
    return "~" + path[len(home):] if path == home or path.startswith(home + "/") else path

def under(path: str, roots: list[str] | set[str]) -> bool:
    """True when the path is one of the roots or inside one of them."""
    return any(path == root or path.startswith(root.rstrip("/") + "/") for root in roots)

def uri_path(uri: str) -> str:
    """The local path of a file:// URI ("" for another scheme)."""
    uri = html.unescape(uri.strip())
    if not uri.startswith("file://") or "/" not in uri[7:]:
        return ""
    rest = uri[7:]
    rest = rest if rest.startswith("/") else rest[rest.find("/"):]
    return os.fsdecode(urllib.parse.unquote_to_bytes(rest))

def metafy(data: bytes) -> bytes:
    """A text as zsh writes it in its history (bytes of its token range escaped by 0x83)."""
    out = bytearray()
    for byte in data:
        if byte == 0 or 0x83 <= byte <= 0x9F or byte == 0xA2:
            out += bytes((0x83, byte ^ 0x20))
        else:
            out.append(byte)
    return bytes(out)

class Root:
    """Root commands: run with sudo -A when --root was given (a password window), else kept to be printed."""

    def __init__(self, allowed: bool) -> None:
        default = Path.home() / ".local/bin/sudo-askpass"
        self.askpass = os.environ.get("SUDO_ASKPASS") or (str(default) if default.is_file() else "")
        self.allowed = allowed and (os.geteuid() == 0 or bool(self.askpass))
        self.pending: list[str] = []

    def __call__(self, command: list[str], stdin: str | None = None, timeout: float = 7200) -> subprocess.CompletedProcess | None:
        if os.geteuid() == 0:
            return run(command, timeout, stdin)
        if not self.allowed:
            prefix = f"SUDO_ASKPASS={self.askpass} sudo -A " if self.askpass else "sudo "
            self.pending.append(prefix + shlex.join(command) + (f"  <<< {stdin.strip()!r}" if stdin else ""))
            return None
        os.environ["SUDO_ASKPASS"] = self.askpass
        return run(["sudo", "-A", *command], timeout, stdin)

# =========================
# Places: mounts, disks, memory
# =========================
@dataclass
class Mount:
    point: str
    fstype: str
    source: str
    options: list[str]

@dataclass
class Disk:
    name: str = ""
    model: str = ""
    rotational: bool = False
    discard: bool = False
    crypt: bool = False
    usb: bool = False

DISKS: dict[str, Disk | None] = {}

def unescape_mount(text: str) -> str:
    return re.sub(r"\\([0-7]{3})", lambda match: chr(int(match.group(1), 8)), text)

def mounts() -> list[Mount]:
    table = []
    with open("/proc/self/mountinfo", encoding="utf-8", errors="surrogateescape") as stream:
        for line in stream:
            left, _, right = line.rstrip("\n").partition(" - ")
            fields, tail = left.split(" "), right.split(" ")
            if len(fields) > 5 and len(tail) > 2:
                table.append(Mount(unescape_mount(fields[4]), tail[0], unescape_mount(tail[1]), fields[5].split(",") + tail[2].split(",")))
    return table

def mount_of(path: str, table: list[Mount]) -> Mount:
    """The mount holding a path: the longest mount point above it (the last one mounted when stacked)."""
    best: Mount | None = None
    for mount in table:
        if under(path, [mount.point]) and (best is None or len(mount.point) >= len(best.point)):
            best = mount
    return best or Mount("/", "unknown", "", [])

def disk_of(source: str) -> Disk | None:
    """The disk under a mount source (lsblk, followed down through LUKS / LVM): kind, TRIM, encryption."""
    if source in DISKS:
        return DISKS[source]
    disk = None
    if source.startswith("/dev/"):
        try:
            nodes = json.loads(run(["lsblk", "-J", "-s", "-b", "-o", "NAME,TYPE,ROTA,DISC-MAX,TRAN,MODEL,RM", source]).stdout)["blockdevices"]
        except (ValueError, KeyError, TypeError):
            nodes = []
        if nodes:
            disk = Disk(discard=int(nodes[0].get("disc-max") or 0) > 0)
            stack = list(nodes)
            while stack:
                node = stack.pop()
                stack.extend(node.get("children") or [])
                disk.crypt |= node.get("type") == "crypt"
                if node.get("type") == "disk":
                    disk.name, disk.model = node.get("name") or "", (node.get("model") or "").strip()
                    disk.rotational = node.get("rota") in (True, 1, "1")
                    disk.usb = node.get("tran") == "usb" or (node.get("rm") in (True, 1, "1") and not disk.rotational)
    DISKS[source] = disk
    return disk

def remote(mount: Mount) -> bool:
    return mount.fstype in REMOTE or (mount.fstype.startswith("fuse.") and mount.fstype not in IN_PLACE)

def medium(mount: Mount) -> str:
    if mount.fstype in RAM:
        return "RAM"
    disk = disk_of(mount.source)
    if disk is None:
        return "remote" if remote(mount) else "unknown"
    return ("USB flash" if disk.usb else "HDD" if disk.rotational else "SSD") + (", LUKS" if disk.crypt else "")

def meminfo() -> dict[str, int]:
    info = {}
    with open("/proc/meminfo", encoding="utf-8") as stream:
        for line in stream:
            key, _, value = line.partition(":")
            info[key] = int(value.split()[0]) * 1024 if value.split() else 0
    return info

def swaps() -> list[dict]:
    areas = []
    with open("/proc/swaps", encoding="utf-8") as stream:
        for line in list(stream)[1:]:
            parts = line.split()
            if len(parts) >= 5:
                areas.append({"name": parts[0].replace("\\040", " "), "type": parts[1], "size": int(parts[2]) * 1024,
                              "used": int(parts[3]) * 1024, "priority": parts[4]})
    return areas

def reserve_of(mount: Mount, given: float | None, home: str, table: list[Mount]) -> int:
    """Space left free by a zero fill: what was asked, else 256 MB on the filesystem of the system or the home."""
    if given is not None:
        return int(given * MB)
    return 256 * MB if mount.point in (mount_of(home, table).point, mount_of("/", table).point) else 0

# =========================
# Files: items, flags, extents, holders
# =========================
@dataclass
class Item:
    path: str
    kind: str
    size: int
    dev: int
    ino: int
    nlink: int
    mtime: int
    top: bool = False
    flags: int = 0
    shared: bool = False
    inline: bool = False
    extra: bool = False

def item_of(path: str, info: os.stat_result, top: bool) -> Item:
    mode = info.st_mode
    kind = "dir" if stat.S_ISDIR(mode) else "file" if stat.S_ISREG(mode) else "link" if stat.S_ISLNK(mode) else "other"
    return Item(path, kind, info.st_size if kind == "file" else 0, info.st_dev, info.st_ino, info.st_nlink,
                info.st_mtime_ns, top)

def collect(targets: list[str], points: set[str], keep: set[str], notes: list[str]) -> list[Item]:
    """Every entry of the targets (folders walked without following links nor entering another mount)."""
    items = []
    for target in targets:
        info = os.lstat(target)
        items.append(item_of(target, info, True))
        if not stat.S_ISDIR(info.st_mode):
            continue
        for root, dirs, files in os.walk(target, onerror=lambda error: notes.append(f"unreadable: {error.filename}")):
            kept = []
            for name in dirs + files:
                path = os.path.join(root, name)
                if path in points or path in keep:
                    notes.append(f"{path}: {'another filesystem mounted here' if path in points else 'the running conversation'}, left out")
                    continue
                try:
                    entry = os.lstat(path)
                except OSError as error:
                    notes.append(f"{path}: {error.strerror}")
                    continue
                items.append(item_of(path, entry, False))
                if name in dirs and stat.S_ISDIR(entry.st_mode):
                    kept.append(name)
            dirs[:] = kept
    return items

def get_flags(fd: int) -> int:
    try:
        return struct.unpack_from("i", fcntl.ioctl(fd, FS_IOC_GETFLAGS, bytes(8)))[0]
    except OSError:
        return 0

def extents(fd: int) -> list[tuple[int, int, int, int]] | None:
    """The extents of an open file (logical, physical, length, flags) by FIEMAP; None when the filesystem has none."""
    found: list[tuple[int, int, int, int]] = []
    start, count = 0, 128
    while True:
        buffer = bytearray(struct.pack("=QQIIII", start, (1 << 64) - 1 - start, FIEMAP_FLAG_SYNC, 0, count, 0) + bytes(56 * count))
        try:
            fcntl.ioctl(fd, FS_IOC_FIEMAP, buffer)
        except OSError:
            return None
        mapped = struct.unpack_from("=I", buffer, 20)[0]
        for index in range(mapped):
            logical, physical, length, _, _, flags = struct.unpack_from("=QQQQQI", buffer, 32 + 56 * index)
            found.append((logical, physical, length, flags))
        if mapped < count or (found and found[-1][3] & FIEMAP_LAST):
            return found
        start = found[-1][0] + found[-1][2]

def blocks(mapping: list[tuple[int, int, int, int]] | None) -> list[tuple[int, int]] | None:
    """The physical ranges of an extent list, merged (inline data has no block of its own)."""
    if mapping is None or any(flags & FIEMAP_INLINE for _, _, _, flags in mapping):
        return None
    merged: list[list[int]] = []
    for _, physical, length, _ in sorted(mapping, key=lambda extent: extent[1]):
        if merged and merged[-1][0] + merged[-1][1] == physical:
            merged[-1][1] += length
        else:
            merged.append([physical, length])
    return [(start, length) for start, length in merged]

def probe(item: Item) -> None:
    """Flags (NOCOW, immutable, append only) and extents (shared, inline) of a file."""
    if item.kind != "file":
        return
    try:
        fd = os.open(item.path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_CLOEXEC)
    except OSError:
        return
    try:
        item.flags = get_flags(fd)
        for _, _, _, flags in extents(fd) or []:
            item.shared |= bool(flags & FIEMAP_SHARED)
            item.inline |= bool(flags & FIEMAP_INLINE)
    finally:
        os.close(fd)

def fs_top(path: str) -> str:
    """The highest folder above a path on the same filesystem (subvolume)."""
    device, current = os.lstat(path).st_dev, os.path.dirname(path)
    while current != "/":
        parent = os.path.dirname(current)
        try:
            if os.lstat(parent).st_dev != device:
                break
        except OSError:
            break
        current = parent
    return current

def link_names(items: list[Item], notes: list[str], home: str) -> list[Item]:
    """The other names (hard links) of the files of the targets, found with find -xdev: in the home first, then the
    whole filesystem when some are still missing."""
    missing: dict[tuple[int, int], list[Item]] = {}
    for item in items:
        if item.kind == "file" and item.nlink > 1:
            missing.setdefault((item.dev, item.ino), []).append(item)
    missing = {key: found for key, found in missing.items() if len(found) < found[0].nlink}
    extra: list[Item] = []
    for device in {key[0] for key in missing}:
        keys = [key for key in missing if key[0] == device]
        top = fs_top(missing[keys[0]][0].path)
        starts = [home] if under(home, [top]) and os.lstat(home).st_dev == device else []
        for start in starts + [top]:
            wanted = [key for key in keys if len(missing[key]) < missing[key][0].nlink]
            if not wanted:
                break
            test: list[str] = []
            for _, inode in wanted:
                test += ["-o", "-inum", str(inode)]
            known = {item.path for key in wanted for item in missing[key]}
            output = run(["find", start, "-xdev", "(", *test[1:], ")", "-printf", "%p\\0"], timeout=1800).stdout
            for path in filter(None, output.split("\0")):
                try:
                    info = os.lstat(path)
                except OSError:
                    continue
                if path not in known and (info.st_dev, info.st_ino) in missing:
                    known.add(path)
                    extra.append(item_of(path, info, False))
                    extra[-1].extra = True
                    missing[(info.st_dev, info.st_ino)].append(extra[-1])
        for key in keys:
            found = missing[key]
            if len(found) < found[0].nlink:
                notes.append(f"{short(found[0].path, home)}: {found[0].nlink - len(found)} other name(s) not found on {top}")
    return extra

def openers(paths: set[str], dirs: list[str]) -> dict[str, list[str]]:
    """The processes that have one of these files open or mapped, or their working folder in one of the folders."""
    found: dict[str, list[str]] = {}
    for pid in os.listdir("/proc"):
        if not pid.isdigit() or int(pid) == os.getpid():
            continue
        base = f"/proc/{pid}"
        try:
            with open(f"{base}/comm", encoding="utf-8", errors="replace") as stream:
                name = f"{stream.read().strip()} ({pid})"
        except OSError:
            continue
        hits: set[str] = set()
        try:
            for fd in os.listdir(f"{base}/fd"):
                try:
                    target = os.readlink(f"{base}/fd/{fd}")
                except OSError:
                    continue
                if target in paths:
                    hits.add(target)
            with open(f"{base}/maps", encoding="utf-8", errors="surrogateescape") as stream:
                for line in stream:
                    parts = line.rstrip("\n").split(None, 5)
                    if len(parts) == 6 and parts[5] in paths:
                        hits.add(parts[5])
            cwd = os.readlink(f"{base}/cwd")
            hits.update(folder for folder in dirs if under(cwd, [folder]))
        except OSError:
            pass
        for hit in hits:
            found.setdefault(hit, []).append(name)
    return found

# =========================
# Erase
# =========================
@dataclass
class Result:
    files: int = 0
    dirs: int = 0
    others: int = 0
    zeroed: int = 0
    names: int = 0
    verified: int = 0
    placement: dict[str, int] = field(default_factory=dict)
    failed: list[str] = field(default_factory=list)
    folders: set[str] = field(default_factory=set)

LIBC = ctypes.CDLL(None, use_errno=True)

def rename_noreplace(dfd: int, old: str, new: str) -> bool:
    """Renames inside a folder without ever replacing an existing name; False when the new name is taken."""
    renameat2 = getattr(LIBC, "renameat2", None)
    if renameat2 is not None:
        if renameat2(dfd, os.fsencode(old), dfd, os.fsencode(new), RENAME_NOREPLACE) == 0:
            return True
        code = ctypes.get_errno()
        if code == errno.EEXIST:
            return False
        if code not in (errno.EINVAL, errno.ENOSYS, errno.ENOTSUP):
            raise OSError(code, os.strerror(code), old)
    try:
        os.lstat(new, dir_fd=dfd)
        return False
    except FileNotFoundError:
        os.rename(old, new, src_dir_fd=dfd, dst_dir_fd=dfd)
        return True

def wipe_name(path: str, thorough: bool) -> str:
    """Writes zeros over a name: two renames of the same length (the second one lands on the old slot of a folder
    block), then, when thorough, shorter and shorter names, each synced. Returns the last name."""
    parent, current = os.path.split(path)
    length = len(os.fsencode(current))
    lengths = [length, length, *range(length - 1, 0, -1)] if thorough else [length, length]
    dfd = os.open(parent or ".", os.O_RDONLY | os.O_DIRECTORY | os.O_CLOEXEC)
    try:
        for size in lengths:
            for char in FILLERS:
                if char * size != current and rename_noreplace(dfd, current, char * size):
                    current = char * size
                    break
            if thorough:
                os.fsync(dfd)
    finally:
        os.close(dfd)
    return os.path.join(parent, current)

def data_ranges(fd: int, size: int) -> list[tuple[int, int]]:
    """The parts of a file that hold data (holes of a sparse file left out)."""
    ranges: list[tuple[int, int]] = []
    position = 0
    try:
        while position < size:
            start = os.lseek(fd, position, os.SEEK_DATA)
            stop = min(os.lseek(fd, start, os.SEEK_HOLE), size)
            ranges.append((start, stop))
            position = stop
    except OSError as error:
        if error.errno != errno.ENXIO:
            return [(0, size)] if size else []
    return ranges

def zero_file(path: str, verify: bool) -> tuple[int, str, bool | None]:
    """Zeros over the data of a file and the tail of its last block, synced, read back, truncated.

    Returns the bytes written, where they went (in place / moved / unknown) and the read back (None: not checked)."""
    try:
        fd = os.open(path, os.O_RDWR | os.O_NOFOLLOW | os.O_CLOEXEC)
    except PermissionError:
        fd = os.open(path, os.O_WRONLY | os.O_NOFOLLOW | os.O_CLOEXEC)
        verify = False
    try:
        info = os.fstat(fd)
        block = max(os.fstatvfs(fd).f_frsize, 512)
        mapping = extents(fd)
        inline = any(flags & FIEMAP_INLINE for _, _, _, flags in mapping or [])
        before = blocks(mapping)
        ranges = data_ranges(fd, info.st_size)
        if ranges and ranges[-1][1] == info.st_size:
            ranges[-1] = (ranges[-1][0], -(-info.st_size // block) * block)
        zeros, written = bytes(CHUNK), 0
        for start, stop in ranges:
            position = start
            while position < stop:
                count = os.pwrite(fd, memoryview(zeros)[:min(CHUNK, stop - position)], position)
                position, written = position + count, written + count
        os.fsync(fd)
        after = blocks(extents(fd))
        placement = ("inline" if inline else "unknown" if before is None or after is None or not before
                     else "in place" if before == after else "moved")
        verified = None
        if verify:
            os.posix_fadvise(fd, 0, 0, os.POSIX_FADV_DONTNEED)
            verified = True
            for start, stop in ranges:
                position = start
                while position < stop and verified:
                    data = os.pread(fd, min(CHUNK, stop - position), position)
                    if not data:
                        break
                    verified = data == zeros[:len(data)]
                    position += len(data)
        os.ftruncate(fd, 0)
        os.fsync(fd)
        os.posix_fadvise(fd, 0, 0, os.POSIX_FADV_DONTNEED)
        return written, placement, verified
    finally:
        os.close(fd)

def wipe_xattrs(path: str) -> None:
    """The user extended attributes (origin URL of a download, tags...) overwritten with zeros, then removed."""
    try:
        names = os.listxattr(path, follow_symlinks=False)
    except OSError:
        return
    for name in names:
        if name.startswith("user."):
            try:
                os.setxattr(path, name, bytes(len(os.getxattr(path, name, follow_symlinks=False))), follow_symlinks=False)
                os.removexattr(path, name, follow_symlinks=False)
            except OSError:
                pass

def writable(items: list[Item]) -> None:
    """Gives the owner the write right on the files and folders being erased (a read-only file of the user)."""
    for item in items:
        try:
            info = os.lstat(item.path)
            need = stat.S_IWUSR | (stat.S_IXUSR | stat.S_IRUSR if item.kind == "dir" else 0)
            if item.kind in ("file", "dir") and info.st_uid == os.getuid() and info.st_mode & need != need:
                os.chmod(item.path, stat.S_IMODE(info.st_mode) | need)
        except OSError:
            pass

def erase_items(items: list[Item], result: Result, verify: bool, home: str) -> None:
    """The content of each file zeroed once (hard links share it), then every name wiped and removed, folders last."""
    writable(items)
    zeroed: set[tuple[int, int]] = set()
    order = [item for item in items if item.kind != "dir"]
    order += sorted((item for item in items if item.kind == "dir"), key=lambda item: item.path.count("/"), reverse=True)
    for item in order:
        try:
            if item.kind == "file" and (item.dev, item.ino) not in zeroed:
                size, placement, verified = zero_file(item.path, verify)
                zeroed.add((item.dev, item.ino))
                result.zeroed += size
                result.placement[placement] = result.placement.get(placement, 0) + 1
                result.verified += verified is True
                if verified is False:
                    result.failed.append(f"{short(item.path, home)}: read back, not all zeros")
            wipe_xattrs(item.path)
            final = wipe_name(item.path, item.top or item.extra)
            result.names += 1
            (os.rmdir if item.kind == "dir" else os.unlink)(final)
            result.files += item.kind == "file"
            result.dirs += item.kind == "dir"
            result.others += item.kind in ("link", "other")
            result.folders.add(os.path.dirname(item.path))
        except OSError as error:
            result.failed.append(f"{short(item.path, home)}: {error.strerror or error}")
    os.sync()

def erase_paths(paths: list[str], result: Result, verify: bool, home: str) -> None:
    """Erases paths found as traces (files or folders), the same way as the targets."""
    notes: list[str] = []
    existing = [path for path in paths if os.path.lexists(path)]
    items = collect(existing, set(), set(), notes)
    for item in items:
        item.top = item.path in existing
    erase_items(items, result, verify, home)
    result.failed += notes

def rewrite(path: str, data: bytes, old_size: int) -> None:
    """New content over a file in place: zeros over every old byte first (synced), then the content, truncated."""
    fd = os.open(path, os.O_RDWR | os.O_NOFOLLOW | os.O_CLOEXEC)
    try:
        zeros, position = bytes(min(CHUNK, max(old_size, 1))), 0
        while position < old_size:
            position += os.pwrite(fd, zeros[:min(len(zeros), old_size - position)], position)
        os.fsync(fd)
        view, position = memoryview(data), 0
        while position < len(data):
            position += os.pwrite(fd, view[position:position + CHUNK], position)
        os.ftruncate(fd, len(data))
        os.fsync(fd)
        os.posix_fadvise(fd, 0, 0, os.POSIX_FADV_DONTNEED)
    finally:
        os.close(fd)

# =========================
# Traces
# =========================
@dataclass
class Trace:
    kind: str
    path: str
    action: str
    detail: str = ""
    count: int = 0
    default: bool = True
    files: list[str] = field(default_factory=list)
    repo: str = ""
    id: str = ""

    def __post_init__(self) -> None:
        if not self.id:
            self.id = hashlib.sha1(f"{self.kind}\0{self.path}".encode(errors="surrogateescape")).hexdigest()[:6]

@dataclass
class Context:
    home: str
    targets: list[str]
    paths: list[str]
    regex: re.Pattern | None
    needles: list[bytes]
    keep: set[str]
    search: list[str]
    table: list[Mount]

def covered(path: str, ctx: Context) -> bool:
    return bool(path) and under(path, ctx.targets)

def needles_of(targets: list[str], paths: list[str], home: str) -> list[bytes]:
    """The forms under which a target path is written elsewhere: absolute, ~/..., file:// URI, JSON escaped, zsh."""
    forms: set[str] = set()
    spaced = [path for path in paths if " " in os.path.basename(path)][:300]
    for path in targets + spaced:
        forms.add(path)
        if path.startswith(home + "/"):
            forms.add("~" + path[len(home):])
        for safe in ("/!$&'()*+,:=@~", "/"):
            forms.add("file://" + urllib.parse.quote(os.fsencode(path), safe=safe))
        forms.update(json.dumps(path, ensure_ascii=escape)[1:-1] for escape in (False, True))
    encoded = {form.encode(errors="surrogateescape") for form in forms if form}
    encoded |= {metafy(form) for form in encoded}
    return sorted(encoded, key=len, reverse=True)

def pattern_of(path_needles: list[bytes], names: list[bytes], text: list[bytes]) -> re.Pattern | None:
    """One regex for every needle: a path with the rest of the path after it, a name or a text as they are."""
    parts = [re.escape(needle) + rb"(?:/[^\s\"'<>\\\x00]*)?(?![\w.\-])" for needle in path_needles]
    parts += [rb"(?<![\w.\-])" + re.escape(name) + rb"(?![\w.\-])" for name in names]
    parts += [re.escape(piece) for piece in text]
    return re.compile(b"|".join(parts)) if parts else None

def candidates(places: list[str], needles: list[bytes]) -> list[str]:
    """The files of these places holding one of the needles (rg -F, else a slower scan)."""
    places = [place for place in places if os.path.lexists(place)]
    needles = [needle for needle in needles if needle and b"\n" not in needle]
    if not places or not needles:
        return []
    if shutil.which("rg"):
        try:
            output = subprocess.run(["rg", "-l", "-F", "-a", "--hidden", "--no-ignore", "--no-messages", "--null", "-f", "-",
                                     "--", *places], input=b"\n".join(needles) + b"\n", capture_output=True, timeout=3600).stdout
            return sorted({os.fsdecode(path) for path in output.split(b"\0") if path})
        except (OSError, subprocess.SubprocessError):
            pass
    found = []
    for place in places:
        walk = [(place, [], [""])] if os.path.isfile(place) else os.walk(place)
        for folder, _, names in walk:
            for name in names:
                path = os.path.join(folder, name) if name else folder
                try:
                    with open(path, "rb") as stream, mmap.mmap(stream.fileno(), 0, access=mmap.ACCESS_READ) as data:
                        if any(data.find(needle) >= 0 for needle in needles):
                            found.append(path)
                except (OSError, ValueError):
                    continue
    return found

def png_uri(path: str) -> str:
    """The Thumb::URI written in a thumbnail (PNG tEXt chunk)."""
    try:
        with open(path, "rb") as stream:
            data = stream.read(8192)
    except OSError:
        return ""
    position = 8
    while position + 8 <= len(data):
        length, kind = int.from_bytes(data[position:position + 4], "big"), data[position + 4:position + 8]
        if kind == b"IDAT":
            break
        if kind == b"tEXt":
            key, _, value = data[position + 8:position + 8 + length].partition(b"\0")
            if key == b"Thumb::URI":
                return value.decode("utf-8", "replace")
        position += 12 + length
    return ""

def trash_traces(ctx: Context) -> list[Trace]:
    found: list[Trace] = []
    uid = os.getuid()
    places = [(Path(ctx.home, ".local/share/Trash"), "")]
    for point in {mount_of(target, ctx.table).point for target in ctx.targets}:
        places += [(Path(point, f".Trash-{uid}"), point), (Path(point, ".Trash", str(uid)), point)]
    for place, top in places:
        info, files, gone = place / "info", place / "files", []
        if not info.is_dir():
            continue
        for entry in sorted(info.glob("*.trashinfo")):
            name, origin = entry.name[:-len(".trashinfo")], ""
            try:
                for line in entry.read_text(errors="replace").splitlines():
                    if line.startswith("Path="):
                        origin = os.fsdecode(urllib.parse.unquote_to_bytes(line[5:].strip()))
            except OSError:
                continue
            origin = origin if origin.startswith("/") else os.path.join(top or "/", origin)
            stored = str(files / name)
            if under(stored, ctx.targets):
                gone.append(name)
                found.append(Trace("trash", str(entry), "erase", "the trash record of a target (its name and origin)"))
            elif covered(origin, ctx):
                gone.append(name)
                found.append(Trace("trash", stored, "erase", f"in the trash (was {short(origin, ctx.home)})",
                                   files=[stored, str(entry)]))
            else:
                for target in ctx.targets:
                    inner = os.path.join(stored, os.path.relpath(target, origin)) if under(target, [origin]) else ""
                    if inner and os.path.lexists(inner):
                        found.append(Trace("trash", inner, "erase", "inside a folder of the trash", files=[inner]))
        sizes = place / "directorysizes"
        if gone and sizes.is_file():
            found.append(Trace("trash", str(sizes), "sizes", "the size record of trashed folders", files=gone))
    expunged = Path(ctx.home, ".local/share/Trash/expunged")
    if expunged.is_dir() and any(expunged.iterdir()):
        found.append(Trace("trash", str(expunged), "erase", "left by an interrupted emptying of the trash", default=False,
                           files=[str(path) for path in expunged.iterdir()]))
    return found

def thumbnail_traces(ctx: Context) -> list[Trace]:
    found = []
    for root in [Path(ctx.home, ".cache/thumbnails"), *sorted(Path(ctx.home, ".var/app").glob("*/cache/thumbnails"))]:
        hits = []
        for folder, _, names in os.walk(root):
            hits += [os.path.join(folder, name) for name in names
                     if name.endswith(".png") and covered(uri_path(png_uri(os.path.join(folder, name))), ctx)]
        if hits:
            found.append(Trace("thumbnails", str(root), "erase", f"{len(hits)} thumbnail(s) of it", len(hits), files=hits))
    return found

def recent_traces(ctx: Context) -> list[Trace]:
    found = []
    for path in [Path(ctx.home, ".local/share/recently-used.xbel"), *sorted(Path(ctx.home, ".var/app").glob("*/data/recently-used.xbel"))]:
        try:
            data = path.read_bytes()
        except OSError:
            continue
        count = sum(1 for match in XBEL.finditer(data) if covered(uri_path(match.group(1).decode("utf-8", "replace")), ctx))
        if count:
            found.append(Trace("recent", str(path), "xbel", f"{count} entr{'y' if count == 1 else 'ies'} of the recent files", count))
    for entry in sorted(Path(ctx.home, ".local/share/RecentDocuments").glob("*.desktop")):
        try:
            text = entry.read_text(errors="replace")
        except OSError:
            continue
        if any(covered(uri_path(line.split("=", 1)[1]), ctx) for line in text.splitlines() if line.startswith("URL")):
            found.append(Trace("recent", str(entry), "erase", "KDE recent document"))
    return found

def editor_traces(ctx: Context) -> list[Trace]:
    found, seen = [], set(ctx.paths)
    for path in ctx.paths[:20000]:
        folder, name = os.path.split(path)
        for form in SIBLINGS:
            candidate = os.path.join(folder, form.format(name))
            if candidate not in seen and os.path.lexists(candidate):
                seen.add(candidate)
                found.append(Trace("editor", candidate, "erase", "editor copy, swap, undo or lock file"))
    for relative, separator in [(folder, "%") for folder in SWAP_DIRS] + [(folder, "!") for folder in EMACS_DIRS]:
        folder = Path(ctx.home, relative)
        if not folder.is_dir():
            continue
        prefixes = [target.replace("/", separator) for target in ctx.targets]
        for entry in folder.iterdir():
            core = re.sub(r"(\.~\d+~|~)$", "", entry.name.strip("#"))
            cores = {core, re.sub(r"\.s(w[a-p]|v[a-z])$", "", core)}
            if any(core == prefix or core.startswith(prefix + separator) for core in cores for prefix in prefixes):
                found.append(Trace("editor", str(entry), "erase", f"{'vim / neovim' if separator == '%' else 'emacs'} swap, undo or backup"))
    for base in CODE_DIRS:
        for entries in sorted(Path(ctx.home, base, "User/History").glob("*/entries.json")):
            try:
                resource = json.loads(entries.read_text(errors="replace")).get("resource", "")
            except (OSError, ValueError, AttributeError):
                continue
            if covered(uri_path(resource), ctx):
                found.append(Trace("editor", str(entries.parent), "erase", "VS Code local history (copies of the file)"))
        for folder, _, names in os.walk(Path(ctx.home, base, "Backups")):
            for name in names:
                path = os.path.join(folder, name)
                try:
                    with open(path, "rb") as stream:
                        first = stream.readline(65536).split(b" ", 1)[0]
                except OSError:
                    continue
                if covered(uri_path(first.decode("utf-8", "replace")), ctx):
                    found.append(Trace("editor", path, "erase", "VS Code unsaved backup"))
    return found

def file_history_traces(ctx: Context) -> list[Trace]:
    """The backups of the content Claude Code made before editing a file (~/.claude/file-history/<session>/<hash>@vN)."""
    projects, base = Path(ctx.home, ".claude/projects"), Path(ctx.home, ".claude/file-history")
    if not projects.is_dir() or not base.is_dir():
        return []
    names = sorted({os.fsencode(os.path.basename(path)) for path in ctx.paths} - {b""})
    found = []
    for transcript in candidates([str(projects)], names):
        if not transcript.endswith(".jsonl"):
            continue
        cwd, keys = "", []
        with open(transcript, "rb") as stream:
            for line in stream:
                if not cwd and b'"cwd"' in line:
                    match = re.search(rb'"cwd":\s*"((?:[^"\\]|\\.)*)"', line)
                    cwd = json.loads(b'"' + match.group(1) + b'"') if match else ""
                if b'"trackedFileBackups"' in line:
                    try:
                        backups = (json.loads(line).get("snapshot") or {}).get("trackedFileBackups") or {}
                    except (ValueError, AttributeError):
                        continue
                    keys += [(key, value["backupFileName"]) for key, value in backups.items()
                             if isinstance(value, dict) and value.get("backupFileName")]
        session = base / Path(transcript).stem
        hashes = {name.split("@")[0] for key, name in keys if covered(key if key.startswith("/") else os.path.join(cwd, key), ctx)}
        files = sorted({path for digest in hashes for path in glob.glob(glob.escape(str(session / digest)) + "@*")})
        if files:
            found.append(Trace("file-history", str(session), "erase", f"{len(files)} backup(s) of its content made by Claude Code",
                               len(files), files=files))
    return found

def mention_traces(ctx: Context, session: str) -> list[Trace]:
    """Files that write its path (or the text): histories, Claude Code / xcluster data, editor state, search places."""
    if ctx.regex is None:
        return []
    places = [str(Path(ctx.home, relative)) for relative in HISTORIES + EDITOR_STATE + TRACE_FILES + TRACE_DIRS] + ctx.search
    files = [path for path in candidates(places, ctx.needles)
             if not under(path, ctx.targets) and "/.claude/file-history/" not in path and not path.endswith("recently-used.xbel")]
    busy = openers(set(files), [])
    found = []
    for path in files:
        try:
            with open(path, "rb") as stream:
                data = stream.read()
        except OSError:
            continue
        count = sum(1 for _ in ctx.regex.finditer(data))
        if not count:
            continue
        kind = "claude" if "/.claude" in path else "xcluster" if "cluster" in path else "file"
        age, job = time.time() - os.lstat(path).st_mtime, os.environ.get("CLAUDE_JOB_DIR", "")
        if under(path, ctx.keep) or (session and session in path) or (job and under(path, [job]) and not under(path, [job + "/tmp"])):
            found.append(Trace(kind, path, "later", "this conversation: erase it once it is closed", count))
        elif path in busy:
            found.append(Trace(kind, path, "later", f"in use by {', '.join(busy[path])}: run again once it is closed", count))
        elif path.endswith(".jsonl") and "/projects/" in path and age < 600:
            found.append(Trace(kind, path, "later", "a conversation running now (changed less than 10 min ago)", count))
        elif any(path.endswith("/" + name) for name in HISTORIES):
            found.append(Trace("history", path, "lines", f"{count} mention(s): the lines removed", count))
        elif any(part in path for part in WHOLE) or re.search(r"/\.claude/jobs/[^/]+/tmp/", path):
            found.append(Trace(kind, path, "erase", f"{count} mention(s) in a disposable file: erased whole", count))
        elif b"\0" in data[:65536] and not path.endswith(("shada", "viminfo")):
            found.append(Trace(kind, path, "report", f"{count} mention(s) in a binary file: erase it whole if it must go", count))
        else:
            found.append(Trace(kind, path, "redact", f"{count} mention(s) replaced by zeros of the same length", count,
                               default=not path.endswith("/.claude.json")))
    return found

def git_traces(ctx: Context) -> list[Trace]:
    found, repos = [], {}
    for target in ctx.targets:
        folder = target if os.path.isdir(target) and not os.path.islink(target) else os.path.dirname(target)
        top = run(["git", "-C", folder, "rev-parse", "--show-toplevel"]).stdout.strip()
        if top:
            repos.setdefault(top, []).append(target)
    for top, targets in repos.items():
        if under(top, targets):
            remotes = sorted(set(run(["git", "-C", top, "remote"]).stdout.split()))
            if remotes:
                found.append(Trace("git", top, "report", f"a whole repository: its history goes with it, the copies on {', '.join(remotes)} stay"))
            continue
        relative = [os.path.relpath(target, top) for target in targets]
        commits = run(["git", "-C", top, "log", "--all", "--format=%h", "--", *relative]).stdout.split()
        if commits:
            pushed = run(["git", "-C", top, "log", "--remotes", "--format=%h", "-1", "--", *relative]).stdout.strip()
            found.append(Trace("git", top, "report", f"in {len(commits)} commit(s){', pushed' if pushed else ''}: only a history rewrite "
                               f"removes it (git filter-repo --invert-paths --path {relative[0]}, then a force push)", len(commits)))
        git_dir = run(["git", "-C", top, "rev-parse", "--path-format=absolute", "--git-common-dir"]).stdout.strip()
        files = [path for path in ctx.paths if under(path, targets) and os.path.isfile(path) and not os.path.islink(path)]
        staged = [line.replace("\t", " ").split(" ", 3) for line in run(["git", "-C", top, "ls-files", "-s", "--", *relative]).stdout.splitlines()]
        blobs = {fields[1] for fields in staged if len(fields) > 2}
        if files:
            blobs |= set(run(["git", "-C", top, "hash-object", "--stdin-paths"], stdin="\n".join(files) + "\n").stdout.split())
        never = [fields[3] for fields in staged if len(fields) > 3
                 and not run(["git", "-C", top, "log", "--all", "--format=%h", "-1", "--", fields[3]]).stdout.strip()]
        if never:
            found.append(Trace("git-index", top, "git-rm", f"{len(never)} file(s) in the index, never committed: git rm --cached", files=never))
        for blob in sorted(blobs):
            if run(["git", "-C", top, "cat-file", "-e", blob]).returncode != 0:
                continue
            if run(["git", "-C", top, "log", "--all", "--format=%h", "-1", f"--find-object={blob}"]).stdout.strip():
                continue
            loose = os.path.join(git_dir, "objects", blob[:2], blob[2:])
            if os.path.exists(loose):
                found.append(Trace("git-object", loose, "git-object", f"a copy of its content in {short(git_dir, ctx.home)} (never committed)",
                                   repo=top))
            else:
                found.append(Trace("git-object", f"{git_dir}:{blob}", "report", "a copy of its content packed in .git: "
                                   "git reflog expire --expire-unreachable=now --all && git gc --prune=now (every unreachable object goes)"))
    return found

def other_traces(ctx: Context, text: bool) -> list[Trace]:
    """Places erase cannot clean (cloud, backups, snapshots: reported), the search index (optional), the clipboard."""
    found = []
    for target in ctx.targets:
        folder = os.path.dirname(target)
        while folder not in ("", "/"):
            for marker, service in SYNC_MARKERS.items():
                if os.path.lexists(os.path.join(folder, marker)):
                    found.append(Trace("cloud", folder, "report", f"{service} syncs {short(folder, ctx.home)}: the cloud keeps its copy, versions and trash"))
            folder = os.path.dirname(folder)
        mount = mount_of(target, ctx.table)
        if remote(mount):
            found.append(Trace("remote", mount.point, "report", f"{mount.fstype}: the server keeps what its disks, snapshots and backups hold"))
        if mount.fstype in ("btrfs", "zfs", "bcachefs", "nilfs2"):
            for place in [*SNAPSHOTS, os.path.join(mount.point, ".snapshots")]:
                if os.path.lexists(place):
                    found.append(Trace("snapshots", place, "report", f"snapshots of {mount.point} may hold it: delete them as root "
                                       f"(btrfs subvolume list -s {mount.point}; snapper / timeshift)"))
    try:
        nextcloud = Path(ctx.home, ".config/Nextcloud/nextcloud.cfg").read_text(errors="replace")
        for line in nextcloud.splitlines():
            if "localPath=" in line and any(under(target, [line.split("=", 1)[1].rstrip("/")]) for target in ctx.targets):
                found.append(Trace("cloud", line.split("=", 1)[1], "report", "Nextcloud syncs it: the cloud keeps its copy, versions and trash"))
    except OSError:
        pass
    tools = sorted({name for place, name in BACKUPS.items() if os.path.lexists(place if place.startswith("/") else os.path.join(ctx.home, place))})
    if tools:
        found.append(Trace("backup", ", ".join(tools), "report", "the backups made before keep it: delete it there (or those backups)"))
    index = Path(ctx.home, ".cache/tracker3/files")
    if index.is_dir() and (text or any(under(target, [ctx.home]) for target in ctx.targets)):
        found.append(Trace("index", str(index), "index", "LocalSearch keeps names and extracted text: its database erased, it indexes again",
                           default=False))
    if ctx.regex is not None and shutil.which("wl-paste") and os.environ.get("WAYLAND_DISPLAY"):
        try:
            clip = subprocess.run(["wl-paste", "--no-newline"], capture_output=True, timeout=5).stdout
        except (OSError, subprocess.SubprocessError):
            clip = b""
        if clip and ctx.regex.search(clip):
            found.append(Trace("clipboard", "clipboard", "clear", "the clipboard holds it"))
    return found

def find_traces(ctx: Context, session: str, text: bool) -> list[Trace]:
    traces: dict[str, Trace] = {}
    finders = [lambda: mention_traces(ctx, session), lambda: other_traces(ctx, text)]
    if ctx.targets:
        finders = [lambda: trash_traces(ctx), lambda: thumbnail_traces(ctx), lambda: recent_traces(ctx),
                   lambda: editor_traces(ctx), lambda: file_history_traces(ctx), lambda: git_traces(ctx)] + finders
    for finder in finders:
        for trace in finder():
            if trace.id not in traces and not (trace.action == "erase" and under(trace.path, ctx.targets)):
                traces[trace.id] = trace
    return sorted(traces.values(), key=lambda trace: (trace.action in ("report", "later"), trace.kind, trace.path))

def drop_lines(data: bytes, regex: re.Pattern, fish: bool) -> bytes:
    """A history without the lines (fish: the entries) that mention it."""
    lines = data.splitlines(keepends=True)
    if not fish:
        return b"".join(line for line in lines if not regex.search(line))
    entries: list[list[bytes]] = []
    for line in lines:
        if line.startswith(b"- cmd:") or not entries:
            entries.append([])
        entries[-1].append(line)
    return b"".join(b"".join(entry) for entry in entries if not regex.search(b"".join(entry)))

def apply(trace: Trace, ctx: Context, result: Result, verify: bool) -> str:
    """Does what a trace says; returns what was done in a few words."""
    if trace.action == "erase":
        before = result.names
        erase_paths(trace.files or [trace.path], result, verify, ctx.home)
        return f"erased ({result.names - before} name(s))"
    if trace.action == "git-object":
        if os.path.basename(os.path.dirname(trace.path)) + os.path.basename(trace.path) in run(["git", "-C", trace.repo, "ls-files", "-s"]).stdout:
            return "kept: the index still uses it (its git-rm trace was skipped)"
        erase_paths([trace.path], result, verify, ctx.home)
        return "erased"
    if trace.action in ("redact", "lines", "xbel", "sizes"):
        regex = ctx.regex or re.compile(b"(?!)")
        with open(trace.path, "rb") as stream:
            data = stream.read()
        if trace.action == "xbel":
            new = XBEL.sub(lambda match: b"" if covered(uri_path(match.group(1).decode("utf-8", "replace")), ctx) else match.group(0), data)
        elif trace.action == "lines":
            new = drop_lines(data, regex, trace.path.endswith("fish_history"))
        elif trace.action == "sizes":
            gone = {os.fsencode(name) for name in trace.files}
            new = b"".join(line for line in data.splitlines(keepends=True)
                           if urllib.parse.unquote_to_bytes(line.rstrip(b"\n").rsplit(b" ", 1)[-1]) not in gone)
        else:
            new = regex.sub(lambda match: b"0" * (match.end() - match.start()), data)
        rewrite(trace.path, new, len(data))
        return f"{trace.count or len(trace.files)} removed"
    if trace.action == "git-rm":
        done = run(["git", "-C", trace.path, "rm", "--cached", "--quiet", "--ignore-unmatch", "--", *trace.files])
        return "removed from the index" if done.returncode == 0 else f"git rm failed: {done.stderr.strip()[:120]}"
    if trace.action == "index":
        run(["systemctl", "--user", "stop", "localsearch-3.service"])
        erase_paths([str(path) for path in Path(trace.path).iterdir()], result, verify, ctx.home)
        run(["systemctl", "--user", "start", "localsearch-3.service"])
        return "database erased, indexing again"
    if trace.action == "clear":
        return "cleared" if run(["wl-copy", "--clear"]).returncode == 0 else "wl-copy --clear failed"
    return ""

# =========================
# Free space, memory, device
# =========================
def fill_free(folder: str, reserve: int) -> tuple[int, str]:
    """Fills the free space of a filesystem with zeros (a NOCOW file on btrfs), then removes the file."""
    path = os.path.join(folder, f".erase-fill-{os.getpid()}")
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_CLOEXEC, 0o600)
    written, note = 0, ""
    try:
        fstype = mount_of(os.path.realpath(folder), mounts()).fstype
        if fstype == "btrfs":
            try:
                fcntl.ioctl(fd, FS_IOC_SETFLAGS, struct.pack("q", get_flags(fd) | FS_NOCOW_FL))
            except OSError:
                return 0, "btrfs: the fill file could not be made NOCOW (compression would keep the zeros off the disk)"
        zeros = bytes(8 * MB)
        while True:
            vfs = os.fstatvfs(fd)
            room = vfs.f_bavail * vfs.f_frsize - reserve
            if room < vfs.f_frsize:
                break
            try:
                written += os.write(fd, zeros[:max(vfs.f_frsize, min(len(zeros), room) // vfs.f_frsize * vfs.f_frsize)])
            except OSError as error:
                if error.errno not in (errno.ENOSPC, errno.EDQUOT, errno.EFBIG):
                    raise
                break
        os.fsync(fd)
        vfs = os.fstatvfs(fd)
        if fstype.startswith("ext") and vfs.f_bfree > vfs.f_bavail and os.geteuid() != 0:
            note = f"{human((vfs.f_bfree - vfs.f_bavail) * vfs.f_frsize)} reserved for root not filled (--root fills them)"
        if reserve:
            note += ("; " if note else "") + f"{human(reserve)} kept free, not filled (--reserve 0 fills it)"
    finally:
        os.close(fd)
        os.unlink(path)
        os.sync()
    return written, note

def wipe_free(mount: Mount, folder: str, fill: bool, reserve: int, root: Root, lines: list[str]) -> None:
    """The free space of one filesystem: fstrim when its disk takes TRIM, a zero fill when asked or without TRIM."""
    os.sync()
    if mount.fstype in RAM:
        lines.append(f"{mount.point}: in RAM, the memory step covers it")
        return
    if remote(mount):
        lines.append(f"{mount.point}: {mount.fstype}, the free space of the server is out of reach")
        return
    disk = disk_of(mount.source)
    if disk and disk.discard:
        done = root(["fstrim", "-v", mount.point])
        if done is not None:
            lines.append(f"{mount.point}: " + (done.stdout.strip() or "trimmed") if done.returncode == 0 else f"{mount.point}: fstrim failed: {done.stderr.strip()[:200]}")
    if fill or not (disk and disk.discard):
        if root.allowed and os.geteuid() != 0:
            done = root([sys.executable, os.path.abspath(__file__), "_fill", folder, "--reserve", str(reserve / MB)])
            lines.append(f"{mount.point}: {done.stdout.strip() if done and done.returncode == 0 else 'zero fill as root failed'}")
        else:
            written, note = fill_free(folder, reserve)
            lines.append(f"{mount.point}: {human(written)} of free space filled with zeros" + (f"; {note}" if note else ""))
        if mount.fstype in COW:
            lines.append(f"{mount.point}: {mount.fstype} metadata free space (names, small inline files) is only reached by TRIM")

def fill_folder(mount: Mount, near: list[str], home: str, table: list[Mount]) -> str:
    """A folder of that filesystem where the fill file can be written."""
    for folder in [*near, home, mount.point]:
        if os.path.isdir(folder) and os.access(folder, os.W_OK) and mount_of(os.path.realpath(folder), table).point == mount.point:
            return folder
    return mount.point

def scrub_ram(margin: int, cap: int) -> int:
    """Takes the free RAM page by page (the kernel hands each page zeroed) down to the margin, then gives it back."""
    taken, maps = 0, []
    try:
        while not cap or taken < cap:
            room = meminfo()["MemAvailable"] - margin
            size = min(256 * MB, room, cap - taken if cap else room) // mmap.PAGESIZE * mmap.PAGESIZE
            if size < 16 * MB:
                break
            area = mmap.mmap(-1, size, mmap.MAP_PRIVATE | mmap.MAP_ANONYMOUS)
            try:
                area.madvise(MADV_POPULATE_WRITE)
            except (OSError, ValueError):
                for offset in range(0, size, mmap.PAGESIZE):
                    area[offset] = 0
            maps.append(area)
            taken += size
    finally:
        for area in maps:
            area.close()
    return taken

def swap_steps(area: dict) -> list[tuple[list[str], bool]]:
    """The root commands that empty a swap area, zero it and make it again (command, may fail)."""
    name, priority = area["name"], area["priority"]
    if name.startswith("/dev/zram"):
        size, algorithm = (run(["zramctl", "--raw", "--noheadings", "--bytes", "--output", "DISKSIZE,ALGORITHM", name]).stdout.split() + ["", ""])[:2]
        return [(["swapoff", name], False), (["zramctl", "--reset", name], False),
                (["zramctl", "--size", size or str(area["size"]), "--algorithm", algorithm.strip("[]") or "zstd", name], False),
                (["mkswap", name], False), (["swapon", "-p", priority, name], False)]
    if area["type"] == "partition":
        fields = dict(re.findall(r'(\w+)="([^"]*)"', run(["lsblk", "-n", "-P", "-o", "UUID,LABEL", name]).stdout))
        make = ["mkswap"] + (["-U", fields["UUID"]] if fields.get("UUID") else []) + (["-L", fields["LABEL"]] if fields.get("LABEL") else [])
        return [(["swapoff", name], False), (["blkdiscard", "-z", "-f", name], False), (["blkdiscard", "-f", name], True),
                (make + [name], False), (["swapon", "-p", priority, name], False)]
    return [(["swapoff", name], False), (["dd", "if=/dev/zero", f"of={name}", "bs=1M", f"count={area['size'] // MB}",
             "conv=notrunc,fsync", "status=none"], False), (["mkswap", name], False), (["swapon", "-p", priority, name], False)]

def memory_step(margin: int, cap: int, caches: bool, swap: bool, root: Root, lines: list[str]) -> None:
    if swap:
        for area in swaps():
            available = meminfo()["MemAvailable"]
            if area["used"] + margin > available:
                lines.append(f"swap {area['name']}: holds {human(area['used'])}, {human(available)} free: left as it is "
                             "(close programs or restart, then erase.py memory --swap --root)")
                continue
            for command, optional in swap_steps(area):
                done = root(command)
                if done is not None and done.returncode != 0 and not optional:
                    lines.append(f"swap {area['name']}: {shlex.join(command)} failed: {done.stderr.strip()[:200]}")
                    break
            else:
                lines.append(f"swap {area['name']}: emptied, zeroed and made again" if root.allowed else f"swap {area['name']}: root commands below")
    if caches:
        os.sync()
        done = root(["tee", "/proc/sys/vm/drop_caches"], stdin="3\n")
        if done is not None:
            lines.append("page cache, names and inodes cached by the kernel dropped" if done.returncode == 0 else f"drop_caches failed: {done.stderr.strip()[:120]}")
    taken = scrub_ram(margin, cap)
    lines.append(f"free RAM zeroed: {human(taken)} (a margin of {human(margin)} kept for the system)")

def verify_device(device: str) -> int:
    """Reads 258 samples of 1 MB spread over a device (O_DIRECT): all must be zeros."""
    fd = os.open(device, os.O_RDONLY | os.O_DIRECT)
    try:
        size = os.lseek(fd, 0, os.SEEK_END)
        buffer = mmap.mmap(-1, MB)
        offsets = sorted({0, max(0, size - MB) // 4096 * 4096} | {size // 257 * index // 4096 * 4096 for index in range(1, 257)})
        bad = []
        for offset in offsets:
            count = os.preadv(fd, [buffer], offset)
            if buffer[:count] != bytes(count):
                bad.append(offset)
        print(f"read back: {len(offsets)} samples of 1 MB, {len(bad)} not zero" + (f" (first at byte {bad[0]})" if bad else ""))
        return 1 if bad else 0
    finally:
        os.close(fd)

# =========================
# Plan
# =========================
def get_text(args: argparse.Namespace) -> str:
    """The text to erase: from a saved plan (same code), a hidden window, stdin or a file; never from the command line."""
    runtime = os.environ.get("XDG_RUNTIME_DIR", "")
    saved = os.path.join(runtime, f"erase-text-{getattr(args, 'confirm', '')}") if runtime and getattr(args, "confirm", "") else ""
    if saved and os.path.isfile(saved):
        with open(saved, encoding="utf-8", errors="surrogateescape") as stream:
            return stream.read()
    if args.text_ask:
        done = run(["zenity", "--entry", "--hide-text", "--title", "erase", "--text", "Text to erase everywhere (hidden):"], timeout=600)
        if done.returncode != 0:
            sys.exit("erase.py: no text given (zenity cancelled or missing: use --text-stdin)")
        return done.stdout.rstrip("\n")
    if args.text_stdin:
        return sys.stdin.read().rstrip("\n")
    if args.text_file:
        with open(args.text_file, encoding="utf-8", errors="surrogateescape") as stream:
            return stream.read().rstrip("\n")
    return ""

def protected(path: str, home: str, table: list[Mount], keep: set[str]) -> str:
    """Why a target is refused ("" when it may be erased)."""
    if not os.path.lexists(path):
        return "not found"
    if path == "/" or under(home, [path]):
        return "the root, the home folder or a folder above it"
    if any(path == mount.point for mount in table):
        return "a mount point (erase what is inside it, or the whole device with: erase.py device)"
    if under(path, keep):
        return "the conversation running now: erase it once it is closed"
    if path == os.environ.get("CLAUDE_JOB_DIR"):
        return "the folder of the job running now"
    if path in OPEN or (not under(path, [home]) and not under(path, list(OPEN)) and under(path, list(SYSTEM))):
        return "a system folder or file: not for erase"
    return ""

def keep_paths(home: str, session: str) -> set[str]:
    """The running conversation (transcript and its folder): never erased now."""
    keep = set()
    if session:
        for transcript in glob.glob(os.path.join(home, ".claude/projects/*", glob.escape(session) + ".jsonl")):
            keep |= {transcript, transcript[:-len(".jsonl")]}
    return keep

def describe(mount: Mount, how: str) -> str:
    """What overwriting with zeros guarantees on that filesystem and disk."""
    kind = medium(mount)
    if how == "ram":
        return "zeros over its pages in RAM; pages swapped out before stay in the swap (memory --swap)"
    if how == "remote":
        return "zeros sent to the server: nothing is known of its disks, snapshots or backups"
    if how == "overlay":
        return "the upper layer only: a copy in a lower layer (image) stays"
    text = "zeros over its own blocks" if how == "in place" else "zeros on new blocks, its old blocks freed: --free trims or fills them"
    if kind.startswith("SSD"):
        text += "; TRIM drops the old flash cells (the drive erases them later)"
    elif kind.startswith("USB"):
        text += "; a USB stick without TRIM may keep old cells: erase.py device for certainty"
    elif kind.startswith("HDD") and how == "in place":
        text += "; no old byte stays on the platter"
    return text + ("; LUKS: the disk only ever held ciphertext" if "LUKS" in kind else "")

def method(item: Item, mount: Mount) -> str:
    if mount.fstype in RAM:
        return "ram"
    if remote(mount):
        return "remote"
    if mount.fstype in ("overlay", "aufs"):
        return "overlay"
    if item.shared or item.inline:
        return "copy on write"
    if mount.fstype == "btrfs":
        return "in place" if item.flags & FS_NOCOW_FL or "nodatacow" in mount.options else "copy on write"
    return "copy on write" if mount.fstype in COW else "in place"

def text_pieces(text: str) -> list[bytes]:
    """The text as it may be written: whole, each long line of it, JSON escaped."""
    pieces = [text.encode(errors="surrogateescape")] if text else []
    if "\n" in text:
        pieces += [line.encode(errors="surrogateescape") for line in text.splitlines() if len(line.strip()) >= 16]
    pieces += [json.dumps(piece.decode(errors="surrogateescape"))[1:-1].encode() for piece in pieces]
    return sorted(set(pieces) - {b""}, key=len, reverse=True)

def free_text(mount: Mount, point: str) -> str:
    """What --free does on that filesystem, with its size and time."""
    if mount.fstype in RAM:
        return "RAM: --memory covers it"
    if remote(mount):
        return "out of reach (remote)"
    try:
        vfs = os.statvfs(point)
        free = vfs.f_bavail * vfs.f_frsize
    except OSError:
        free = 0
    disk = disk_of(mount.source)
    if disk and disk.discard:
        return f"fstrim {point} (root); --fill also zeroes the {human(free)} free"
    speed = SPEED.get(medium(mount).split(",")[0], 100 * MB)
    return f"zero fill of the {human(free)} free (about {max(1, round(free / speed / 60))} min)"

def analyse(args: argparse.Namespace) -> tuple[dict, dict]:
    """Everything run would do, as a plan (printed / JSON) and the state run uses."""
    home = os.path.realpath(os.path.expanduser(args.home or "~"))
    table = mounts()
    session = os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    keep = keep_paths(home, session)
    refused, targets = [], []
    for raw in args.targets:
        path = os.path.abspath(os.path.expanduser(raw))
        if args.follow or not os.path.basename(path):
            path = os.path.realpath(path)
        else:
            path = os.path.join(os.path.realpath(os.path.dirname(path)), os.path.basename(path))
        reason = protected(path, home, table, keep)
        if reason:
            refused.append(f"{raw}: {reason}")
        elif path not in targets:
            targets.append(path)
    targets = [path for path in targets if not under(path, [other for other in targets if other != path])]
    notes: list[str] = []
    items = collect(targets, {mount.point for mount in table}, keep, notes)
    for item in items:
        probe(item)
    items += link_names(items, notes, home)
    text = get_text(args) if args.text_ask or args.text_stdin or args.text_file or getattr(args, "confirm", "") else ""
    pieces = text_pieces(text)
    paths = [item.path for item in items]
    path_needles = needles_of(targets, paths, home) if targets else []
    names = sorted({os.fsencode(os.path.basename(target)) for target in targets}) if args.match_name else []
    ctx = Context(home, targets, paths, pattern_of(path_needles, names, pieces), path_needles + names + pieces, keep,
                  [os.path.realpath(os.path.expanduser(folder)) for folder in args.search or []], table)
    warnings = list(notes)
    holders = openers({item.path for item in items if item.kind == "file"}, [item.path for item in items if item.kind == "dir"])
    for path, names_of in sorted(holders.items()):
        warnings.append(f"{short(path, home)} is open in {', '.join(names_of)}: it may keep a copy in memory and write it back (close it first)")
    for item in items:
        if item.flags & (FS_IMMUTABLE_FL | FS_APPEND_FL):
            warnings.append(f"{short(item.path, home)} is immutable / append only: root must clear it first (chattr -i -a)")
        if item.shared:
            warnings.append(f"{short(item.path, home)} shares its blocks with a copy (cp --reflink, snapshot): that copy keeps the data")
        if item.extra:
            warnings.append(f"{short(item.path, home)} is another name (hard link) of the same file: erased too")
    traces = find_traces(ctx, session, bool(text))
    groups: dict[str, dict] = {}
    for item in items:
        mount = mount_of(item.path, table)
        group = groups.setdefault(mount.point, {"mount": mount.point, "fstype": mount.fstype, "medium": medium(mount), "files": 0,
                                                "bytes": 0, "how": {}, "notes": []})
        group["files"] += item.kind == "file"
        group["bytes"] += item.size if item.kind == "file" else 0
        how = method(item, mount)
        group["how"][how] = group["how"].get(how, 0) + 1
    for point, group in groups.items():
        mount = mount_of(point, table)
        group["guarantee"] = {how: describe(mount, how) for how in group["how"]}
        if "data=journal" in mount.options:
            group["notes"].append("data=journal: copies of the data went through the journal (overwritten as it wraps)")
        if mount.fstype in JOURNALED:
            group["notes"].append("old names and metadata stay in the journal until it wraps")
        if mount.fstype in COW:
            group["notes"].append("old names, small inline files and metadata are freed blocks: trimmed by --free (with --root)")
        group["free"] = free_text(mount, point)
    info, areas = meminfo(), swaps()
    swapped = sum(area["used"] for area in areas)
    margin = int(args.margin * MB)
    listing = "\0".join(f"{item.path}:{item.kind}:{item.ino}:{item.size}:{item.mtime}" for item in sorted(items, key=lambda entry: entry.path))
    plan = {
        "code": hashlib.sha256((text + "\0" + listing).encode(errors="surrogateescape")).hexdigest()[:8],
        "home": home, "targets": [short(target, home) for target in targets], "paths": targets, "refused": refused, "text": bool(text),
        "items": {kind: sum(item.kind == kind for item in items) for kind in ("file", "dir", "link", "other")},
        "bytes": sum(item.size for item in items if item.kind == "file"), "filesystems": list(groups.values()), "warnings": warnings,
        "traces": [asdict(trace) for trace in traces],
        "memory": {"available": info.get("MemAvailable", 0), "total": info.get("MemTotal", 0), "swapped": swapped, "margin": margin,
                   "swaps": areas, "swap_fits": swapped + margin <= info.get("MemAvailable", 0),
                   "init_on_free": "init_on_free=1" in Path("/proc/cmdline").read_text()},
    }
    if text and os.environ.get("XDG_RUNTIME_DIR"):
        saved = os.path.join(os.environ["XDG_RUNTIME_DIR"], f"erase-text-{plan['code']}")
        fd = os.open(saved, os.O_WRONLY | os.O_CREAT | os.O_TRUNC | os.O_CLOEXEC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8", errors="surrogateescape") as stream:
            stream.write(text)
        plan["saved_text"] = saved
    return plan, {"items": items, "traces": traces, "ctx": ctx, "table": table}

def show_plan(plan: dict, args: argparse.Namespace) -> None:
    home = plan["home"]
    counts = ", ".join(f"{count} {kind}{'s' if count > 1 else ''}" for kind, count in plan["items"].items() if count)
    print(f"erase plan - code {plan['code']}")
    for line in plan["refused"]:
        print(f"  refused: {line}")
    if plan["targets"]:
        print(f"targets: {', '.join(plan['targets'])} ({counts}, {human(plan['bytes'])})")
    if plan["text"]:
        print("text: given (never printed), searched in the trace places" + (" and " + ", ".join(args.search) if args.search else ""))
    for group in plan["filesystems"]:
        print(f"  {group['mount']} {group['fstype']} ({group['medium']}): {group['files']} file(s), {human(group['bytes'])}")
        for how, count in group["how"].items():
            print(f"    {how} ({count}): {group['guarantee'][how]}")
        for note in group["notes"]:
            print(f"    note: {note}")
    for warning in plan["warnings"]:
        print(f"  ! {warning}")
    if plan["traces"]:
        print("traces (id kind action: where - what; [opt] only with --with ID or --traces all):")
        for trace in plan["traces"]:
            flag = "" if trace["default"] or trace["action"] in ("report", "later") else " [opt]"
            print(f"  {trace['id']} {trace['kind']} {trace['action']}{flag}: {short(trace['path'], home)} - {trace['detail']}")
    else:
        print("traces: none found")
    print("after (run options):")
    for group in plan["filesystems"]:
        print(f"  --free {group['mount']}: {group['free']}")
    memory = plan["memory"]
    print(f"  --memory: {human(memory['available'])} free of {human(memory['total'])}: about {human(max(0, memory['available'] - memory['margin']))} "
          f"of free RAM zeroed ({human(memory['margin'])} kept); with --root the caches are dropped")
    for area in memory["swaps"]:
        print(f"    swap {area['name']} ({area['type']}): {human(area['used'])} used of {human(area['size'])}")
    if memory["swaps"]:
        fits = "fits now" if memory["swap_fits"] else f"does not fit now ({human(memory['swapped'])} swapped): restart, then erase.py memory --swap --root"
        print(f"  --swap (root): every swap area emptied, zeroed and made again - {fits}")
    if not memory["init_on_free"]:
        print("    note: the kernel does not zero freed RAM (no init_on_free=1 on its command line): --memory does it once")
    again = " --text-ask" if plan["text"] and not plan.get("saved_text") else ""
    print(f"run: erase.py run {shlex.join(plan['paths'])}{again} --confirm {plan['code']} [--free] [--memory] [--root]")

def report(result: Result, outcomes: list[str], lines: list[str], root: Root, later: list[Trace], home: str) -> int:
    placement = ", ".join(f"{count} {name}" for name, count in result.placement.items())
    if result.names:
        print(f"erased: {result.files} file(s) ({human(result.zeroed)} of zeros), {result.dirs} folder(s), "
              f"{result.others} link(s) / other; {result.names} name(s) wiped")
    if placement:
        print(f"  blocks: {placement} (moved = copy on write, inline = inside the metadata: the old blocks are free space, "
              "--free trims / fills them)")
    if result.verified:
        print(f"  read back from the disk: {result.verified} file(s), all zeros")
    for line in outcomes:
        print(f"  trace {line}")
    for line in lines:
        print(f"  {line}")
    for trace in later:
        print(f"  left: {trace.kind} {short(trace.path, home)} - {trace.detail}")
    if root.pending:
        print("root steps not run (run them, or run again with --root: a password window opens):")
        for command in root.pending:
            print(f"  {command}")
    for failure in result.failed:
        print(f"  failed: {failure}")
    return 1 if result.failed else 0

# =========================
# Commands
# =========================
def cmd_plan(args: argparse.Namespace) -> int:
    if not args.targets and not (args.text_ask or args.text_stdin or args.text_file):
        sys.stderr.write("erase.py plan: give targets or a text (--text-ask)\n")
        return 2
    plan, _ = analyse(args)
    if args.json:
        print(json.dumps(plan, indent=1, ensure_ascii=False))
    else:
        show_plan(plan, args)
    return 2 if plan["refused"] and not plan["targets"] and not plan["text"] else 0

def cmd_run(args: argparse.Namespace) -> int:
    plan, state = analyse(args)
    if plan["refused"]:
        print("refused: " + "; ".join(plan["refused"]))
        if not plan["targets"] and not plan["text"]:
            return 2
    if args.confirm != plan["code"]:
        print(f"code {args.confirm} does not match the targets now ({plan['code']}): nothing done, run plan again and check it")
        return 3
    ctx, home = state["ctx"], plan["home"]
    result, root, lines, outcomes = Result(), Root(args.root), [], []
    erase_items(state["items"], result, not args.no_verify, home)
    wanted = set(filter(None, (args.with_ids or "").split(",")))
    skipped = set(filter(None, (args.skip or "").split(",")))
    later = [trace for trace in state["traces"] if trace.action in ("report", "later")]
    chosen = [trace for trace in state["traces"] if trace.action not in ("report", "later") and trace.id not in skipped
              and (trace.id in wanted or args.traces == "all" or (args.traces == "default" and trace.default))]
    for trace in sorted(chosen, key=lambda trace: ORDER.get(trace.action, 9)):
        try:
            outcomes.append(f"{trace.id} {trace.kind} {short(trace.path, home)}: {apply(trace, ctx, result, not args.no_verify)}")
        except OSError as error:
            result.failed.append(f"trace {trace.id} {short(trace.path, home)}: {error.strerror or error}")
    later += [trace for trace in state["traces"] if trace.action not in ("report", "later") and trace not in chosen]
    if args.free:
        touched: dict[str, list[str]] = {}
        for folder in sorted(result.folders):
            if os.path.isdir(folder):
                touched.setdefault(mount_of(os.path.realpath(folder), state["table"]).point, []).append(folder)
        for point, near in touched.items():
            mount = mount_of(point, state["table"])
            reserve = reserve_of(mount, args.reserve, home, state["table"])
            wipe_free(mount, fill_folder(mount, near, home, state["table"]), args.fill, reserve, root, lines)
    if args.memory or args.swap:
        memory_step(int(args.margin * MB), int(args.max_mb * MB), args.root, args.swap, root, lines)
    saved = plan.get("saved_text", "")
    if saved and os.path.isfile(saved):
        erase_paths([saved], Result(), False, home)
    return report(result, outcomes, lines, root, later, home)

def cmd_free(args: argparse.Namespace) -> int:
    path, home = os.path.realpath(os.path.expanduser(args.path)), os.path.realpath(os.path.expanduser("~"))
    table = mounts()
    mount, root, lines = mount_of(path, table), Root(args.root), []
    folder = path if os.path.isdir(path) else os.path.dirname(path)
    wipe_free(mount, fill_folder(mount, [folder], home, table), args.fill, reserve_of(mount, args.reserve, home, table), root, lines)
    return report(Result(), [], lines, root, [], home)

def cmd_memory(args: argparse.Namespace) -> int:
    root, lines = Root(args.root), []
    memory_step(int(args.margin * MB), int(args.max_mb * MB), args.caches, args.swap, root, lines)
    return report(Result(), [], lines, root, [], os.path.realpath(os.path.expanduser("~")))

def cmd_device(args: argparse.Namespace) -> int:
    device = os.path.realpath(args.device)
    if not os.path.exists(device) or not stat.S_ISBLK(os.stat(device).st_mode):
        print(f"{args.device}: not a block device")
        return 2
    try:
        top = json.loads(run(["lsblk", "-J", "-b", "-o", "NAME,PATH,TYPE,SIZE,TRAN,MODEL,SERIAL,MOUNTPOINTS,FSTYPE,LABEL", device]).stdout)["blockdevices"][0]
    except (ValueError, KeyError, IndexError, TypeError):
        print(f"{device}: lsblk could not read it")
        return 2
    nodes, stack, problems = [], [top], []
    while stack:
        nodes.append(stack.pop())
        stack.extend(nodes[-1].get("children") or [])
    active = {area["name"] for area in swaps()}
    for node in nodes:
        points = [point for point in node.get("mountpoints") or [] if point]
        if points:
            problems.append(f"{node['path']} is mounted on {', '.join(points)}")
        if node.get("path") in active:
            problems.append(f"{node['path']} is an active swap")
        if node is not top and node.get("type") in ("crypt", "lvm", "md", "raid0", "raid1", "raid5", "raid6", "raid10", "dm"):
            problems.append(f"{node['path']} ({node['type']}) is open on it: close it first")
    code = hashlib.sha256(f"{device}:{top.get('size')}:{top.get('model')}:{top.get('serial')}".encode()).hexdigest()[:8]
    print(f"device {device}: {top.get('type')} {human(int(top.get('size') or 0))} {(top.get('model') or '').strip()} {top.get('tran') or ''} - code {code}")
    for node in nodes[1:]:
        print(f"  {node['path']} {node.get('fstype') or '-'} {node.get('label') or ''} {human(int(node.get('size') or 0))}")
    print("  every block zeroed (blkdiscard -z), then discarded when it takes TRIM, then read back (258 samples)"
          + ("; --sanitize: the drive's own user data erase (nvme format --ses=1)" if args.sanitize else ""))
    if problems:
        print("refused: " + "; ".join(problems))
        return 2
    if not args.confirm:
        print(f"run: erase.py device {device} --confirm {code} --root")
        return 0
    if args.confirm != code:
        print(f"code {args.confirm} does not match {device} ({code}): nothing done")
        return 3
    root, lines = Root(args.root), []
    steps = [(["blkdiscard", "-z", "-f", device], False), (["blkdiscard", "-f", device], True)]
    if args.sanitize and re.fullmatch(r"/dev/nvme\d+n\d+", device):
        steps.append((["nvme", "format", device, "--ses=1", "--force"], False))
    steps.append(([sys.executable, os.path.abspath(__file__), "_verify", device], False))
    for command, optional in steps:
        done = root(command)
        if done is None:
            continue
        lines.append((done.stdout.strip() or f"{shlex.join(command[:2])}: done") if done.returncode == 0 or optional
                     else f"{shlex.join(command)} failed: {(done.stderr or done.stdout).strip()[:200]}")
        if done.returncode != 0 and not optional:
            break
    run(["udevadm", "settle"])
    return report(Result(), [], lines, root, [], os.path.realpath(os.path.expanduser("~")))

def parser_of() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Erase files, folders, a text, the free space, the RAM / swap or a device for good.")
    commands = parser.add_subparsers(dest="command", required=True)
    plan = commands.add_parser("plan", help="what would be erased and how (changes nothing)")
    execute = commands.add_parser("run", help="erase what the plan showed")
    for sub in (plan, execute):
        sub.add_argument("targets", nargs="*", help="files, folders or links")
        text = sub.add_mutually_exclusive_group()
        text.add_argument("--text-ask", action="store_true", help="a text to erase everywhere, asked in a hidden window")
        text.add_argument("--text-stdin", action="store_true", help="the text read from stdin")
        text.add_argument("--text-file", help="the text read from a file")
        sub.add_argument("--search", action="append", help="another folder where the text / path is looked for (repeatable)")
        sub.add_argument("--match-name", action="store_true", help="also look for the bare name of the targets (noisy for common names)")
        sub.add_argument("--follow", action="store_true", help="erase the file a link points to, not the link")
        sub.add_argument("--home", help="the home folder whose traces are cleaned (default: yours)")
        sub.add_argument("--margin", type=float, default=2048, help="RAM kept free for the system by --memory, in MB (default 2048)")
    plan.add_argument("--json", action="store_true", help="the plan as JSON")
    execute.add_argument("--confirm", required=True, help="the code given by plan")
    execute.add_argument("--traces", choices=["default", "all", "none"], default="default", help="which traces to clean (default: all but [opt])")
    execute.add_argument("--with", dest="with_ids", help="ids of optional traces to clean too (comma separated)")
    execute.add_argument("--skip", help="ids of traces to leave (comma separated)")
    execute.add_argument("--free", action="store_true", help="wipe the free space of the filesystems touched")
    execute.add_argument("--fill", action="store_true", help="--free also fills the free space with zeros on a disk with TRIM")
    execute.add_argument("--reserve", type=float, help="MB left free by a zero fill (default 256 on the system / home filesystem, else 0)")
    execute.add_argument("--memory", action="store_true", help="zero the free RAM (with --root: drop the caches)")
    execute.add_argument("--swap", action="store_true", help="empty, zero and make again every swap area (root)")
    execute.add_argument("--max-mb", type=float, default=0, help="at most this much RAM zeroed (default: all but the margin)")
    execute.add_argument("--root", action="store_true", help="run the root steps with sudo -A (a password window)")
    execute.add_argument("--no-verify", action="store_true", help="do not read the files back")
    free = commands.add_parser("free", help="wipe the free space of the filesystem of PATH")
    free.add_argument("path")
    free.add_argument("--fill", action="store_true", help="fill the free space with zeros even when the disk takes TRIM")
    free.add_argument("--reserve", type=float, help="MB left free by the zero fill (default 256 on the system / home filesystem, else 0)")
    free.add_argument("--root", action="store_true", help="fstrim / fill as root with sudo -A")
    memory = commands.add_parser("memory", help="zero the free RAM; caches and swap as root")
    memory.add_argument("--margin", type=float, default=2048, help="RAM kept free for the system, in MB (default 2048)")
    memory.add_argument("--max-mb", type=float, default=0, help="at most this much RAM zeroed")
    memory.add_argument("--caches", action="store_true", help="drop the page cache, names and inodes cached (root)")
    memory.add_argument("--swap", action="store_true", help="empty, zero and make again every swap area (root, needs the free RAM)")
    memory.add_argument("--root", action="store_true", help="run the root steps with sudo -A")
    device = commands.add_parser("device", help="zero a whole block device that is not in use (root)")
    device.add_argument("device")
    device.add_argument("--confirm", default="", help="the code given without --confirm")
    device.add_argument("--sanitize", action="store_true", help="NVMe: also the drive's own user data erase")
    device.add_argument("--root", action="store_true", help="run with sudo -A")
    hidden_fill = commands.add_parser("_fill")
    hidden_fill.add_argument("folder")
    hidden_fill.add_argument("--reserve", type=float, default=0)
    hidden_verify = commands.add_parser("_verify")
    hidden_verify.add_argument("device")
    return parser

def main() -> int:
    args = parser_of().parse_args()
    if args.command == "_fill":
        written, note = fill_free(args.folder, int(args.reserve * MB))
        print(f"{human(written)} of free space filled with zeros (as root)" + (f"; {note}" if note else ""))
        return 0
    if args.command == "_verify":
        return verify_device(args.device)
    return {"plan": cmd_plan, "run": cmd_run, "free": cmd_free, "memory": cmd_memory, "device": cmd_device}[args.command](args)

if __name__ == "__main__":
    sys.exit(main())
