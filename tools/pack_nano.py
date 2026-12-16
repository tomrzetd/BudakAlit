#!/usr/bin/env python3
"""Build / unpack the separate BudakAlit Nano distribution. Standard library only."""
import argparse
import io
import re
from pathlib import Path
import zipfile

KEY = b"BudakAlit:pack:v1:7f3c9a2e5b1d"
ROOT = Path(__file__).resolve().parents[1]

def xor(data):
    return bytes(b ^ KEY[i % len(KEY)] for i,b in enumerate(data))

def read_pack(path):
    return zipfile.ZipFile(io.BytesIO(xor(Path(path).read_bytes())))

def renderer(src, main_pack):
    # Reuse the licensed vendor bundle from the exact upstream standalone editor.
    with read_pack(main_pack) as z:
        upstream = z.read("web/blok_usb.html").decode("utf-8")
    matches = [m for m in re.findall(r"<script\b[^>]*>(.*?)</script\s*>", upstream, re.S|re.I) if "Blockly 13.5.0" in m]
    if len(matches) != 1:
        raise ValueError("Expected one Blockly 13.5.0 vendor bundle; inspect before changing version.")
    web = src/"web"
    html = (web/"nano_editor.template.html").read_text(encoding="utf-8")
    for name, text in [("BLOCKLY_VENDOR", matches[0]), ("NANO_COMPILER", (web/"nano_compiler.js").read_text(encoding="utf-8")), ("NANO_EDITOR", (web/"nano_editor.js").read_text(encoding="utf-8"))]:
        marker = "/*__"+name+"__*/"
        if html.count(marker)!=1 or "</script" in text.lower():
            raise ValueError("Unsafe/missing renderer marker: "+name)
        html = html.replace(marker,text)
    return html.encode("utf-8")

def pack(src, dest, main_pack):
    src=Path(src);dest=Path(dest)
    html=renderer(src,main_pack)
    paths=sorted(p for p in src.rglob("*") if p.is_file() and p.relative_to(src).parts[0] in ("arduino","web","docs","tests","linux") and not any(x in p.relative_to(src).parts for x in ("__pycache__","build",".git")) and (p.suffix in (".ino",".c",".h",".cpp",".html",".js",".md",".sh",".ini") or p.name=="Makefile"))
    required={"arduino/BudakAlit_Nano/BudakAlit_Nano.ino","arduino/BudakAlit_Nano/nano_vm.c","arduino/BudakAlit_Nano/nano_vm.h","docs/NANO.md","web/nano_compiler.js","web/nano_editor.js","web/nano_editor.template.html"}
    if not required.issubset({p.relative_to(src).as_posix() for p in paths}):
        raise ValueError("Incomplete Nano source tree")
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,"w",zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for p in paths:
            name=p.relative_to(src).as_posix()
            if name=="web/blok_nano.html":continue
            z.writestr(zipfile.ZipInfo(name),p.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        z.writestr(zipfile.ZipInfo("web/blok_nano.html"),html,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_bytes(xor(buf.getvalue()))
    print("Nano pack:",dest,len(buf.getvalue()),"bytes")
def unpack(path,dest):
    dest=Path(dest)
    if dest.exists():raise ValueError("Output already exists: "+str(dest))
    with read_pack(path) as z:
        if z.testzip():raise ValueError("Pack CRC invalid")
        for item in z.infolist():
            name=item.filename
            if name.startswith("/") or "\\" in name or ":" in name or any(x in ("",".","..") for x in name.split("/")):
                raise ValueError("Unsafe member: "+name)
        dest.mkdir(parents=True)
        z.extractall(dest)
        print("Extracted",len(z.infolist()),"files to",dest)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="cmd",required=True)
    p=sub.add_parser("pack");p.add_argument("--src",required=True);p.add_argument("--main-pack",default=ROOT/"core/budakalit.pack");p.add_argument("--output",default=ROOT/"core/budakalit-nano.pack")
    u=sub.add_parser("unpack");u.add_argument("--pack",default=ROOT/"core/budakalit-nano.pack");u.add_argument("--output",required=True)
    a=parser.parse_args()
    if a.cmd=="pack":pack(a.src,a.output,a.main_pack)
    else:unpack(a.pack,a.output)
if __name__=="__main__":main()
