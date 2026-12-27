"""use で読み込んだのに使っていない名前を消す。Exact の検査は、これを知らせない。"""
import glob, os, re, sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app")
line = re.compile(r'^use \{? ?(.+?) ?\}? from "(.+)"$')
changed = 0
for path in sorted(glob.glob(f"{root}/**/*.contract", recursive=True)):
    text = open(path).read()
    rows = text.split("\n")
    body = "\n".join(re.sub(r"//.*", "", r) for r in rows if not line.match(r))
    kept = []
    for row in rows:
        found = line.match(row)
        if not found:
            kept.append(row)
            continue
        names = [n.strip() for n in found[1].split(",")]
        used = [n for n in names if re.search(rf"(?<![\w-]){re.escape(n)}(?![\w-])", body)]
        changed += len(names) - len(used)
        if used:
            kept.append(f'use {{ {", ".join(used)} }} from "{found[2]}"')
    result = "\n".join(kept)
    if result != text and "--fix" in sys.argv:
        open(path, "w").write(result)
print(f"使っていない名前: {changed}")
sys.exit(1 if changed and "--fix" not in sys.argv else 0)
