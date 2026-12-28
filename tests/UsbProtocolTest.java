package id.budakalit.usb;
public final class UsbProtocolTest {
    public static void main(String[] args) throws Exception {
        byte[] v="123456789".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        if(Protocol.crc(v,v.length)!=0x29b1)throw new AssertionError("CRC");
        byte[] f=Protocol.frame(129,42,new byte[]{0,66,65,45,85,83,66,49});
        if(!"BA-USB1".equals(new String(Protocol.parse(f,1,42),java.nio.charset.StandardCharsets.US_ASCII)))throw new AssertionError("frame");
        f[12]^=1;
        try{Protocol.parse(f,1,42);throw new AssertionError("corrupt frame accepted");}catch(java.io.IOException expected){}
        System.out.println("Java BA-USB1 frame PASS");
    }
}
