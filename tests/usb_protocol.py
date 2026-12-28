import importlib.util
import pathlib
import binascii

path = pathlib.Path(__file__).resolve().parents[1] / "ports/usb-rp2040/host.py"
spec = importlib.util.spec_from_file_location("ba_usb", path)
host = importlib.util.module_from_spec(spec)
spec.loader.exec_module(host)
assert binascii.crc_hqx(b"123456789", 65535) == 0x29b1
pkt = host.frame(129, 42, b"\0BA-USB1")
assert host.parse(pkt, 1, 42) == b"BA-USB1"
for p in [pkt[:-1], pkt[:12] + bytes([pkt[12]^1]) + pkt[13:], host.frame(129, 43, b"\0BA-USB1"), host.frame(129,42,b"\x02")]:
    try:
        host.parse(p, 1, 42)
        raise AssertionError("invalid frame accepted")
    except IOError:
        pass
print("Python BA-USB1 framing PASS")
