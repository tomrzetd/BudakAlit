"""Offline tests: no network, GPIO or token usage."""
import importlib.util
import pathlib
import sys
import time

linux = pathlib.Path(sys.argv[1]).resolve()
spec = importlib.util.spec_from_file_location("bridge", linux / "telegram_bridge.py")
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)
assert bridge.command("on led", {"led": 8}) == "/io pin 8 on"
assert bridge.command("read led", {"led": 8}) == "/io read 8"
assert bridge.command("off led", {}) is None
assert bridge.command("event 32767", {}) == "/tg event 32767"
for text in ("event 0", "event 32768", "on 8", "on led; reboot", "/io pin 8 on", "run now"):
    assert bridge.command(text, {"led": 8}) is None, text
now = int(time.time())
msg = {"chat": {"type": "private", "id": 42}, "from": {"id": 42}, "date": now, "text": "run"}
assert bridge.authorized(msg, 42, now)
assert not bridge.authorized(msg, 43, now)
assert not bridge.authorized(msg, 42, now + 61)
assert not bridge.authorized(dict(msg, chat={"type": "group", "id": 42}), 42, now)
local = bridge.Local([str(linux / "budakalit-bn1"), "--board", "UZ801"])
try:
    assert local.line() == "READY BudakAlit BN1"
    assert local.ask("/info").startswith("OK BN1 UZ801")
    assert local.ask("/io pin 8 on").startswith("ERR")
    assert local.ask("/blok status").startswith("OK")
    assert local.ask("/tg peek") == "OK 0 0"
finally:
    local.close()
print("UZ801 bridge command grammar, authorization, local protocol and default-deny GPIO PASS")
