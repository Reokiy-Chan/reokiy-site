"""Avatar spike helper (block A): look at a VRChat Unity project and build a WebGL test of an avatar.

Usage (PowerShell, from the repo root):
  python tools/avatar.py inventory "D:/Reo1/Airi Crimson" [--out docs/avatar-spike/inventory.md]
  python tools/avatar.py copy "D:/Reo1/Airi Crimson" "D:/Reo1-spike"
  python tools/avatar.py build-webgl "D:/Reo1-spike" --unity "C:/Program Files/Unity/Hub/Editor/2022.3.22f1/Editor/Unity.exe" --scene Assets/WebSpike/Spike.unity --out public/lab/webgl
  python tools/avatar.py serve public/lab/webgl --port 3482
  python -P tools/avatar.py publish --outfit serene [--src docs/avatar-spike/export-serene]   (skinned export -> public/mascot/<slug>/, <= 8 MB)

Rules: never touches the original project except to read it. `copy` skips top-level Library/Temp/Logs/.git only (nested folders named Library are real package code).
`build-webgl` refuses to run on a folder that has a .git (the original projects are git repos), unless --force.
"""
import argparse, collections, http.server, json, os, re, shutil, subprocess, sys, pathlib

HERE = pathlib.Path(__file__).resolve().parent
SHADER_EXT = (".shader", ".lilcontainer", ".shadergraph", ".orlshader")
# VRCAvatarDescriptor (VRCSDK3A.dll); stable across SDK3 versions.
AVATAR_DESCRIPTOR = "fileID: 542108242, guid: 67cc4cb7839cd3741b63733d5adf0442"
GUID_RE = re.compile(r"^guid: ([0-9a-f]{32})", re.M)
MAT_SHADER_RE = re.compile(r"m_Shader: \{fileID: (-?\d+)(?:, guid: ([0-9a-f]{32}))?")
SKIP_DIRS = {"Library", "Temp", "Logs", "obj", ".git", ".vs", "UserSettings"}


def walk(root, exts):
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in files:
            if f.lower().endswith(exts):
                yield pathlib.Path(dirpath, f)


def read(p):
    try:
        return p.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""


def inventory(args):
    proj = pathlib.Path(args.project)
    assets = proj / "Assets"
    if not assets.is_dir():
        sys.exit(f"no Assets/ in {proj}")
    out = []
    w = out.append

    ver = read(proj / "ProjectSettings" / "ProjectVersion.txt").strip() or "unknown (ProjectSettings/ProjectVersion.txt missing)"
    w(f"# Avatar inventory: {proj.name}\n")
    w(f"- Unity: `{ver.splitlines()[0] if ver else ver}`")
    for d in ("Packages", "ProjectSettings"):
        w(f"- {d}/: {'present' if (proj / d).is_dir() else '**MISSING** (project will not open correctly)'}")
    manifest = proj / "Packages" / "vpm-manifest.json"
    if manifest.exists():
        w("- vpm-manifest.json:\n```json\n" + read(manifest).strip() + "\n```")
    size = sum(p.stat().st_size for p in walk(assets, ("",)))
    w(f"- Assets size: {size / 2**30:.2f} GB")

    # shader GUID -> path (only shaders that live inside the project; packages are not on disk if Packages/ is missing)
    shaders = {}
    for meta in walk(proj, tuple(e + ".meta" for e in SHADER_EXT)):
        m = GUID_RE.search(read(meta))
        if m:
            shaders[m.group(1)] = meta.relative_to(proj).as_posix()[:-5]

    counts, pcss = collections.Counter(), []
    mats = list(walk(assets, (".mat",)))
    for mat in mats:
        m = MAT_SHADER_RE.search(read(mat))
        if not m:
            continue
        key = m.group(2) or f"builtin:{m.group(1)}"
        counts[key] += 1
        if "PCSS" in shaders.get(key, ""):
            pcss.append(mat.relative_to(assets).as_posix())
    w(f"\n## Shaders ({len(mats)} materials)\n")
    w("| Materials | Shader | GUID |\n|---:|---|---|")
    for key, n in counts.most_common(25):
        where = shaders.get(key) or ("built-in" if key.startswith("builtin") else "**not on disk** (package: lilToon/VRCSDK/other)")
        w(f"| {n} | {where} | `{key}` |")
    w(f"\nPCSS4lilToon materials: **{len(pcss)}**")
    for p in pcss[:30]:
        w(f"- {p}")

    w("\n## Avatars (objects with a VRC Avatar Descriptor)\n")
    found = 0
    for f in list(walk(assets, (".unity",))) + list(walk(assets, (".prefab",))):
        text = read(f)
        if AVATAR_DESCRIPTOR not in text:
            continue
        for go_id in re.findall(r"m_GameObject: \{fileID: (\d+)\}\n(?:.*\n){0,6}?.*" + re.escape(AVATAR_DESCRIPTOR), text):
            name = re.search(rf"--- !u!1 &{go_id}\n(?:.*\n)*?\s+m_Name: (.*)", text)
            w(f"- `{f.relative_to(assets).as_posix()}` → **{name.group(1).strip() if name else '(prefab instance)'}**")
            found += 1
    if not found:
        w("- none found (descriptor may live inside prefab instances; open the scenes in Unity)")

    w("\n## Scenes\n")
    for s in walk(assets, (".unity",)):
        w(f"- {s.relative_to(assets).as_posix()}")
    w("\n## Top-level asset folders (shops/creators)\n")
    w(", ".join(sorted(d.name for d in assets.iterdir() if d.is_dir())))
    probs = assets / "problems.txt"
    if probs.exists():
        w("\n## problems.txt\n```\n" + read(probs).strip() + "\n```")

    text = "\n".join(out) + "\n"
    if args.out:
        pathlib.Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        pathlib.Path(args.out).write_text(text, encoding="utf-8")
        print(f"wrote {args.out}")
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        print(text)


def copy(args):
    src, dst = pathlib.Path(args.project), pathlib.Path(args.dest)
    if dst.exists() and any(dst.iterdir()) and not args.update:
        sys.exit(f"{dst} exists and is not empty")
    # robocopy: /E recurse, /XD skip dirs, /MT threads. Exit codes < 8 mean success.
    r = subprocess.run(["robocopy", str(src), str(dst), "/E", "/MT:16", "/NFL", "/NDL", "/NP", "/XD", *[str(src / d) for d in SKIP_DIRS]])
    if r.returncode >= 8:
        sys.exit(f"robocopy failed ({r.returncode})")
    print(f"copied to {dst} (Library/.git skipped; first open in Unity re-imports everything)")


def build_webgl(args):
    proj = pathlib.Path(args.project).resolve()
    if (proj / ".git").exists() and not args.force:
        sys.exit("refusing: this looks like an original project (.git). Run `copy` first, or pass --force.")
    editor = proj / "Assets" / "Editor" / "WebSpike"
    editor.mkdir(parents=True, exist_ok=True)
    for f in ("WebSpikeBuild.cs", "WebSpikePrepare.cs"):
        shutil.copy(HERE / "unity" / f, editor / f)
    (proj / "Assets" / "WebSpike").mkdir(parents=True, exist_ok=True)
    shutil.copy(HERE / "unity" / "Turntable.cs", proj / "Assets" / "WebSpike" / "Turntable.cs")
    out = pathlib.Path(args.out).resolve()
    log = out.parent / "unity-build.log"
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = [args.unity, "-batchmode", "-quit", "-projectPath", str(proj), "-buildTarget", "WebGL",
           "-executeMethod", "WebSpikeBuild.Run", "-spikeScene", args.scene, "-spikeOut", str(out), "-logFile", str(log)]
    print(" ".join(f'"{c}"' if " " in c else c for c in cmd))
    r = subprocess.run(cmd)
    print(f"exit {r.returncode}; log: {log}")
    if r.returncode == 0:
        total = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
        print(f"build size: {total / 2**20:.1f} MB")
        for p in sorted(out.rglob("*")):
            if p.is_file():
                print(f"  {p.stat().st_size / 2**20:8.2f} MB  {p.relative_to(out).as_posix()}")
    sys.exit(r.returncode)


CACHE = False


def extract(args):
    """Copy only the assets listed in deps.txt (plus .meta) and the named packages into a clean project (needs no VRChat SDK)."""
    src, dst = pathlib.Path(args.project), pathlib.Path(args.dest)
    n = 0
    lines = pathlib.Path(args.deps).read_text(encoding="utf-8").splitlines() + ["Assets/WebSpike/Turntable.cs"]
    for line in lines:
        line = line.strip()
        if not line or not (line.startswith("Assets/") or line.startswith("Packages/")):
            continue
        if line.startswith("Packages/") and "nadena.dev.ndmf/__Generated/" not in line and not any(line.startswith("Packages/" + p + "/") for p in args.package):
            continue
        # NDMF writes its baked assets into Packages/nadena.dev.ndmf/__Generated; keep them (GUIDs live in the .meta files) under Assets/
        out = ("Assets/NdmfGenerated/" + line.split("__Generated/", 1)[1]) if "nadena.dev.ndmf/__Generated/" in line else line
        for rel, orel in ((line, out), (line + ".meta", out + ".meta")):
            f = src / rel
            if f.is_file():
                (dst / orel).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, dst / orel)
                n += 1
    for pkg in args.package:
        shutil.copytree(src / "Packages" / pkg, dst / "Packages" / pkg, dirs_exist_ok=True)
    (dst / "ProjectSettings").mkdir(parents=True, exist_ok=True)
    shutil.copy2(src / "ProjectSettings" / "ProjectVersion.txt", dst / "ProjectSettings" / "ProjectVersion.txt")
    shutil.copy2(src / "Packages" / "manifest.json", dst / "Packages" / "manifest.json")
    print(f"copied {n} files + packages {args.package} into {dst}")


class WebGLHandler(http.server.SimpleHTTPRequestHandler):
    """Serves Unity WebGL builds with the headers Brotli/gzip builds need."""
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm", ".js": "application/javascript"}

    def end_headers(self):
        p = self.path.split("?")[0]
        if p.endswith(".br"):
            self.send_header("Content-Encoding", "br")
        elif p.endswith(".gz"):
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Cache-Control", "public, max-age=3600" if CACHE else "no-store")
        super().end_headers()

    def guess_type(self, path):
        base = re.sub(r"\.(br|gz)$", "", str(path))
        return super().guess_type(base)


def serve(args):
    global CACHE
    CACHE = args.cache
    os.chdir(args.dir)
    print(f"http://localhost:{args.port}/  (Ctrl+C to stop)")
    http.server.ThreadingHTTPServer(("127.0.0.1", args.port), WebGLHandler).serve_forever()


def lab(args):
    """Copy the outfit viewer + exported outfits into public/lab/airi (gitignored) for the /lab sandbox."""
    src, dst = pathlib.Path("docs/avatar-spike/three"), pathlib.Path("public/lab/airi")
    if dst.exists():
        shutil.rmtree(dst)
    dst.mkdir(parents=True)
    files = ["outfits.html", "outfits.json", "camera.json", *(p.name for p in src.glob("airi-*.glb")), *(p.name for p in src.glob("mats-*.json") if p.name != "mats-all.json")]
    for f in files:
        shutil.copy2(src / f, dst / f)
    if (src / "tex").is_dir():
        shutil.copytree(src / "tex", dst / "tex")
    total = sum(p.stat().st_size for p in dst.rglob("*") if p.is_file())
    print(f"copied {len(files)} files + tex/ to {dst} ({total / 2**20:.1f} MB). Open http://localhost:3474/lab with `npm run dev -- -p 3474`.")


MASCOT_BUDGET = 8 * 2**20  # bytes, GLB + mats.json + tex/ together (mascot phase 1 budget)


def publish(args):
    """Optimise the skinned export (docs/avatar-spike/export-<slug>/: airi.glb, mats.json, tex/*.png) into public/mascot/<slug>/.

    GLB: gltf-transform optimize with meshopt (no join/simplify/flatten: node names, extras.id, skins and morph targets must survive).
    Textures: PNG -> WebP (max 1024, quality 85) via Pillow; mats.json `tex` paths are rewritten to .webp. Exits 1 when the total is over 8 MB.
    """
    from PIL import Image  # Pillow; Pillow lives in the user site-packages, which `python -I` hides; use `python -P` (no script-dir on sys.path)
    src = pathlib.Path(args.src or f"docs/avatar-spike/export-{args.outfit}")
    dst = pathlib.Path("public/mascot") / args.outfit
    for f in ("airi.glb", "mats.json"):
        if not (src / f).is_file():
            sys.exit(f"missing {src / f} (run the WebSpikePrepare.ExportSkinned batchmode export first)")
    # build in a sibling temp dir; the committed folder is only replaced once everything (incl. the budget check) succeeded
    final = dst
    dst = final.parent / f".{args.outfit}.build"
    if dst.exists():
        shutil.rmtree(dst)
    (dst / "tex").mkdir(parents=True)
    import atexit
    atexit.register(shutil.rmtree, dst, True)

    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "--yes", "@gltf-transform/cli@4.3.0", "optimize", str(src / "airi.glb"), str(dst / "airi.glb"),
           "--compress", "meshopt", "--texture-compress", "webp", "--texture-size", "1024",
           "--prune-attributes", "false", "--simplify", "false", "--join", "false", "--flatten", "false", "--palette", "false", "--instance", "false"]
    print(" ".join(cmd))
    if subprocess.run(cmd).returncode != 0:
        sys.exit("gltf-transform optimize failed")

    n = 0
    for png in sorted((src / "tex").glob("*.png")):
        im = Image.open(png)
        im.load()
        if max(im.size) > 1024:
            im.thumbnail((1024, 1024), Image.LANCZOS)
        if im.mode not in ("RGB", "RGBA"):
            im = im.convert("RGBA" if "A" in im.getbands() or "transparency" in im.info else "RGB")
        im.save(dst / "tex" / (png.stem + ".webp"), "WEBP", quality=85, method=6)
        n += 1

    def fix(o):
        if isinstance(o, dict):
            return {k: (v[:-4] + ".webp" if k == "tex" and isinstance(v, str) and v.lower().endswith(".png") else fix(v)) for k, v in o.items()}
        if isinstance(o, list):
            return [fix(v) for v in o]
        return o
    mats = fix(json.loads((src / "mats.json").read_text(encoding="utf-8")))
    (dst / "mats.json").write_text(json.dumps(mats, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    missing = sorted({t for t in re.findall(r'"tex":"([^"]+)"', json.dumps(mats, ensure_ascii=False)) if not (dst / t).is_file()})
    if missing:
        sys.exit(f"mats.json references {len(missing)} textures that were not written, e.g. {missing[:3]}")

    files = sorted(p for p in dst.rglob("*") if p.is_file())
    total = sum(p.stat().st_size for p in files)
    for p in files:
        print(f"  {p.stat().st_size / 2**20:8.3f} MB  {p.relative_to(dst).as_posix()}")
    print(f"total {total / 2**20:.2f} MB in {len(files)} files ({n} textures) -> {final}  (budget {MASCOT_BUDGET / 2**20:.0f} MB)")
    if total > MASCOT_BUDGET:
        sys.exit(1)
    if final.exists():
        shutil.rmtree(final)
    dst.replace(final)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("inventory", help="unity version, packages, shader census, avatars")
    p.add_argument("project"); p.add_argument("--out")
    p.set_defaults(fn=inventory)
    p = sub.add_parser("copy", help="work copy without Library/.git")
    p.add_argument("project"); p.add_argument("dest"); p.add_argument("--update", action="store_true", help="copy into a non-empty dest (adds missing files)")
    p.set_defaults(fn=copy)
    p = sub.add_parser("extract", help="clean project with only the scene's dependencies")
    p.add_argument("project"); p.add_argument("dest"); p.add_argument("--deps", required=True)
    p.add_argument("--package", action="append", default=[], help="package folder name under Packages/ to copy whole (repeatable)")
    p.set_defaults(fn=extract)
    p = sub.add_parser("build-webgl", help="batchmode WebGL build of one scene")
    p.add_argument("project"); p.add_argument("--unity", required=True); p.add_argument("--scene", required=True)
    p.add_argument("--out", required=True); p.add_argument("--force", action="store_true")
    p.set_defaults(fn=build_webgl)
    p = sub.add_parser("lab", help="copy exported outfits into public/lab/airi for the /lab sandbox")
    p.set_defaults(fn=lab)
    p = sub.add_parser("publish", help="optimise a skinned export into public/mascot/<outfit>/ (GLB meshopt + WebP textures, <= 8 MB)")
    p.add_argument("--outfit", required=True); p.add_argument("--src", help="export dir (default docs/avatar-spike/export-<outfit>)")
    p.set_defaults(fn=publish)
    p = sub.add_parser("serve", help="serve a WebGL build with br/gz headers")
    p.add_argument("dir"); p.add_argument("--port", type=int, default=3482); p.add_argument("--cache", action="store_true", help="send max-age (needed to measure warm loads)")
    p.set_defaults(fn=serve)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
