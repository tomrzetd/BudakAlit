"""BA-USB1 binary host API / terminal for Windows, Linux and x86 stick PCs."""
import argparse
import binascii
import struct
import time

HELLO, ARM, SAFE, WRITE, READ, ADC, PWM, PULSE = range(1, 9)
SCAN, I2C, SPI = 16, 17, 18

def frame(op, seq, payload=b""):
    if not 0 <= op <= 255 or not 0 <= seq <= 255 or len(payload) > 56:
        raise ValueError("invalid frame")
    body = bytes((0x42, 0x41, 1, op, seq, len(payload))) + payload.ljust(56, b"\0")
    return body + struct.pack("<H", binascii.crc_hqx(body, 0xffff))

def parse(data, op, seq):
    if (len(data) != 64 or data[:3] != b"BA\x01" or data[3] != (op | 128)
            or data[4] != seq or not 1 <= data[5] <= 56
            or binascii.crc_hqx(data[:62], 0xffff) != int.from_bytes(data[62:], "little")):
        raise IOError("malformed/mismatched BA-USB1 response")
    if data[6]:
        raise IOError("target status " + str(data[6]))
    return data[7:6 + data[5]]

class Device:
    def __init__(self, port):
        import serial
        self.port = serial.Serial(port, 115200, timeout=0.2, write_timeout=1)
        self.seq = 0
        try:
            self.port.reset_input_buffer()
            if self.call(HELLO) != b"BA-USB1":
                raise IOError("not BudakAlit USB GPIO")
        except Exception:
            self.port.close()
            raise

    def call(self, op, data=b""):
        self.seq = (self.seq + 1) & 255
        pkt = frame(op, self.seq, data)
        if self.port.write(pkt) != 64:
            raise IOError("short write")
        end = time.monotonic() + 2
        buf = bytearray()
        while time.monotonic() < end and len(buf) < 64:
            buf.extend(self.port.read(64-len(buf)))
        return parse(bytes(buf), op, self.seq)

    def arm(self): self.call(ARM)
    def safe(self): self.call(SAFE)
    def write(self, pin, value):
        if not 0 <= pin <= 28 or value not in (0, 1): raise ValueError("pin/value")
        self.call(WRITE, bytes((pin, value)))
    def read(self, pin): return self.call(READ, bytes((pin,)))[0]
    def adc(self, pin): return int.from_bytes(self.call(ADC, bytes((pin,))), "little")
    def pwm(self, pin, duty): self.call(PWM, bytes((pin,duty)))
    def pulse(self,pin,ms): self.call(PULSE, struct.pack("<BH",pin,ms))
    def scan(self):
        return [a for a in range(8,120) if self.call(SCAN,bytes((a,))) == b"\1"]
    def i2c(self, addr, tx, rx):
        if len(tx)>53 or not 0<=rx<=55: raise ValueError("I2C length")
        return self.call(I2C,bytes((addr,len(tx),rx))+tx)
    def spi(self, tx):
        if not 1<=len(tx)<=55: raise ValueError("SPI length")
        return self.call(SPI,tx)
    def close(self):
        try: self.safe()
        finally: self.port.close()
    def __enter__(self): return self
    def __exit__(self, *_): self.close()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("port")
    p.add_argument("op",choices=["info","blink","read","adc","pwm","scan","i2c","spi"])
    p.add_argument("args",nargs="*")
    p.add_argument("--arm",action="store_true",help="explicitly confirm 3.3 V wiring and enabled pins/buses")
    a=p.parse_args()
    with Device(a.port) as d:
        if a.op=="info": print("BA-USB1 OK");return
        if not a.arm: p.error("I/O requires --arm")
        d.arm()
        x=a.args
        if a.op=="blink":
            pin=int(x[0],0)
            for _ in range(5): d.pulse(pin,100);time.sleep(.2)
        elif a.op=="read": print(d.read(int(x[0],0)))
        elif a.op=="adc": print(d.adc(int(x[0],0)))
        elif a.op=="pwm":
            d.pwm(int(x[0],0),int(x[1],0));time.sleep(1)
        elif a.op=="scan": print(" ".join(hex(v) for v in d.scan()))
        elif a.op=="i2c": print(d.i2c(int(x[0],0),bytes.fromhex(x[1]),int(x[2],0)).hex())
        elif a.op=="spi": print(d.spi(bytes.fromhex(x[0])).hex())

if __name__=="__main__": main()
