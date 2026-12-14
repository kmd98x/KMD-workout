"""Render exercise animations with headless Chrome + three.js.

python3 render.py list
python3 render.py stills ID [ID...] [--at 0,0.25,0.5,0.75] [--size 384]
python3 render.py video ID|all [--size 512]
"""
import urllib.parse
import asyncio
from PIL import Image
import base64, functools, http.server, io, json, os, subprocess, sys, threading, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, os.environ.get("OUTDIR", "out"))


def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a, **k):
            pass
    handler = functools.partial(Q, directory=ROOT)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


def arg(name, default):
    if name in sys.argv:
        i = sys.argv.index(name)
        v = sys.argv[i + 1]
        del sys.argv[i : i + 2]
        return v
    return default


async def open_page(p, port, size, fps=24):
    b = await p.chromium.launch(
        executable_path="/usr/bin/google-chrome",
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-proxy-server"],
    )
    pg = await b.new_page(viewport={"width": size, "height": size})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in m.text and "404" not in m.text else None)
    pal = os.environ.get("PAL", "c")
    style = os.environ.get("STYLE", "3d")
    ink = os.environ.get("INK", "app")
    lw = os.environ.get("LW", "1")
    sm = os.environ.get("SM", "2.2")
    extra = "".join(f"&{k.lower()}={urllib.parse.quote(os.environ[k])}" for k in ("BG", "SKIN", "GLOW", "RPAL", "MUSCLES", "DEBUG", "NOSHADOW", "BASIC", "STD", "NOSHEEN") if os.environ.get(k))
    await pg.goto(f"http://127.0.0.1:{port}/render/index.html?size={size}&fps={fps}&pal={pal}&style={style}&ink={ink}&lw={lw}&sm={sm}{extra}")
    for _ in range(200):
        if await pg.evaluate("window.ready === true"):
            break
        if errs:
            raise SystemExit("page error: " + "\n".join(errs))
        await asyncio.sleep(0.05)
    return b, pg, errs


def decode(url):
    return base64.b64decode(url.split(",", 1)[1])


async def main():
    mode = sys.argv[1]
    size = int(arg("--size", "512"))
    at = [float(x) for x in arg("--at", "0,0.25,0.5,0.75").split(",")]
    fps = int(arg("--fps", "24"))
    ids = sys.argv[2:]
    port = serve()
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, port, size, fps)
        allex = await pg.evaluate("window.list()")
        if mode == "list":
            os.makedirs(OUT, exist_ok=True)
            with open(os.path.join(OUT, "list.json"), "w") as f:
                json.dump(allex, f, indent=1, ensure_ascii=False)
            print(len(allex), "exercises")
            return
        if ids == ["all"] or not ids:
            ids = [e["id"] for e in allex]
        elif any(i.endswith("*") for i in ids):
            pref = [i[:-1] for i in ids if i.endswith("*")]
            ids = [e["id"] for e in allex if any(e["id"].startswith(x) for x in pref)] + [i for i in ids if not i.endswith("*")]
        if mode == "stills":
            os.makedirs(os.path.join(OUT, "stills"), exist_ok=True)
            for i in ids:
                try:
                    n = await pg.evaluate(f"window.load({json.dumps(i)})")
                    ims = []
                    for a in at:
                        k = min(n - 1, int(round(a * n)))
                        ims.append(Image.open(io.BytesIO(decode(await pg.evaluate(f"window.frame({k})")))))
                except Exception as e:
                    print("FAIL", i, str(e).splitlines()[0][:200])
                    continue
                W = Image.new("RGB", (size * len(ims), size))
                for j, im in enumerate(ims):
                    W.paste(im, (j * size, 0))
                W.save(os.path.join(OUT, "stills", f"{i}.jpg"), quality=88)
                if errs:
                    print("ERR", i, errs[-3:])
                    errs.clear()
            print("stills ok", len(ids))
        elif mode == "video":
            os.makedirs(os.path.join(OUT, "mp4"), exist_ok=True)
            os.makedirs(os.path.join(OUT, "poster"), exist_ok=True)
            t0 = time.time()
            force = os.environ.get("FORCE") == "1"
            for idx, i in enumerate(ids):
                mp4 = os.path.join(OUT, "mp4", f"{i}.mp4")
                if not force and os.path.exists(mp4) and os.path.getsize(mp4) > 1000 and os.path.exists(os.path.join(OUT, "poster", f"{i}.jpg")):
                    continue
                n = await pg.evaluate(f"window.load({json.dumps(i)})")
                ff = subprocess.Popen(
                    ["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(fps), "-c:v", "mjpeg", "-i", "-",
                     "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                     "-tune", "animation", mp4],
                    stdin=subprocess.PIPE,
                )
                poster = None
                for k in range(n):
                    data = decode(await pg.evaluate(f"window.frame({k}, 'image/jpeg', 0.95)"))
                    ff.stdin.write(data)
                    if k == 0:
                        poster = data
                ff.stdin.close()
                ff.wait()
                # Poster: the first frame, a little more compressed (it is
                # also used as a small thumbnail in lists).
                Image.open(io.BytesIO(poster)).save(os.path.join(OUT, "poster", f"{i}.jpg"), quality=82, optimize=False)
                if errs:
                    print("ERR", i, errs[-3:])
                    errs.clear()
                if idx % 10 == 0:
                    print(f"{idx+1}/{len(ids)} {i} {time.time()-t0:.0f}s", flush=True)
            print("video ok", len(ids), f"{time.time()-t0:.0f}s")
        await b.close()


asyncio.run(main())
