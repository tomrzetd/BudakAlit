#!/usr/bin/env python3
"""Build STM32 Telegram overlay from reviewed files (same pack container as core)."""
import argparse
import io
from pathlib import Path
import zipfile
KEY=b"BudakAlit:pack:v1:7f3c9a2e5b1d"
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--src",default="overlays/stm32-telegram")
    p.add_argument("--unpack",action="store_true")
    p.add_argument("--output",default="core/budakalit-stm-tg.pack")
    a=p.parse_args()
    root=Path(a.src)
    if a.unpack:
        raw=Path(a.output).read_bytes()
        with zipfile.ZipFile(io.BytesIO(bytes(v^KEY[i%len(KEY)] for i,v in enumerate(raw)))) as z:
            if root.exists() or z.testzip():raise ValueError("Destination exists or bad CRC")
            for n in z.namelist():
                if any(x in ("",".","..") for x in n.split("/")) or ":" in n or "\\" in n:raise ValueError("Unsafe path")
            root.mkdir(parents=True)
            z.extractall(root)
        return
    b=io.BytesIO()
    with zipfile.ZipFile(b,"w",zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for f in sorted(root.rglob("*")):
            if f.is_file() and f.suffix in (".c",".h",".ino",".md"):
                z.writestr(zipfile.ZipInfo(f.relative_to(root).as_posix()),f.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    out=Path(a.output);out.parent.mkdir(parents=True,exist_ok=True)
    out.write_bytes(bytes(v^KEY[i%len(KEY)] for i,v in enumerate(b.getvalue())))
if __name__=="__main__":main()
