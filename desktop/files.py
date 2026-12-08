"""Owner-designated flat workspace. Report duplicate files without modifying them."""
import hashlib
import os
import stat
from pathlib import Path
from optimus.actions import Rejected

def ordinary(s):
    return not (getattr(s, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)

def inventory(root, duplicates=False):
    try:
        base = root.lstat()
    except FileNotFoundError:
        raise Rejected("Create your OptimusWorkspace folder and copy in the files you want inspected.")
    if not stat.S_ISDIR(base.st_mode) or not ordinary(base) or root.resolve() != root.absolute():
        raise Rejected("Choose an ordinary workspace directory without links.")
    files = []
    with os.scandir(root) as entries:
        for index, entry in enumerate(entries):
            if index >= 500:
                raise Rejected("Workspace exceeds 500 entries. Choose a smaller folder.")
            info = Path(entry.path).lstat()
            if ordinary(info) and stat.S_ISREG(info.st_mode):
                files.append((Path(entry.path), info))
    files.sort(key=lambda f: f[0].name.casefold())
    if not duplicates:
        return "\n".join(f"{path.name}  ({info.st_size:,} bytes)" for path, info in files) or "No regular files."
    by_size = {}
    for path, info in files:
        by_size.setdefault(info.st_size, []).append((path, info))
    candidates = [p for group in by_size.values() if len(group) > 1 for p in group]
    if sum(i.st_size for _, i in candidates) > 128 * 1024**2:
        raise Rejected("Equal-size candidates exceed the 128 MiB scan budget.")
    groups = {}
    for path, info in candidates:
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            opened = os.fstat(stream.fileno())
            if not os.path.samestat(info, opened) or not ordinary(opened):
                raise Rejected("Workspace changed during scan. Retry.")
            remaining = info.st_size
            while remaining:
                block = stream.read(min(65536, remaining))
                if not block:
                    raise Rejected("File shrank during scan. Retry.")
                digest.update(block)
                remaining -= len(block)
            if stream.read(1) or os.fstat(stream.fileno()).st_mtime_ns != info.st_mtime_ns:
                raise Rejected("File changed during scan. Retry.")
        groups.setdefault(digest.digest(), []).append(path.name)
    matches = [" = ".join(group) for group in groups.values() if len(group) > 1]
    return "\n".join(matches) or "No duplicate file contents."
