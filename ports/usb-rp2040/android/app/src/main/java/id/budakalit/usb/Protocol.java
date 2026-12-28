package id.budakalit.usb;

import java.io.IOException;
import java.util.Arrays;

final class Protocol {
    static final int HELLO=1, ARM=2, SAFE=3, WRITE=4, READ=5, ADC=6, PWM=7, PULSE=8,
            SCAN=16, I2C=17, SPI=18;
    static int crc(byte[] b, int n) {
        int c=0xffff;
        for(int i=0;i<n;i++){
            c^=(b[i]&255)<<8;
            for(int j=0;j<8;j++) c=((c&0x8000)!=0?(c<<1)^0x1021:c<<1)&65535;
        }
        return c;
    }
    static byte[] frame(int op,int seq,byte[] data) {
        if(data.length>56)throw new IllegalArgumentException("Maks. 56 byte");
        byte[] b=new byte[64];b[0]=0x42;b[1]=0x41;b[2]=1;b[3]=(byte)op;b[4]=(byte)seq;b[5]=(byte)data.length;
        System.arraycopy(data,0,b,6,data.length);int c=crc(b,62);b[62]=(byte)c;b[63]=(byte)(c>>8);
        return b;
    }
    static byte[] parse(byte[] b,int op,int seq) throws IOException {
        if(b.length!=64||b[0]!=0x42||b[1]!=0x41||b[2]!=1||(b[3]&255)!=(op|128)||(b[4]&255)!=seq||
            (b[5]&255)<1||(b[5]&255)>56||crc(b,62)!=((b[62]&255)|((b[63]&255)<<8)))
            throw new IOException("Frame invalid / sequence mismatch");
        if(b[6]!=0)throw new IOException("Status target: "+(b[6]&255));
        return Arrays.copyOfRange(b,7,6+(b[5]&255));
    }
}
