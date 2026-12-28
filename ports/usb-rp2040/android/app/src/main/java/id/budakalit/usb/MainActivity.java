package id.budakalit.usb;

import android.app.*;
import android.content.*;
import android.hardware.usb.*;
import android.os.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.view.View;
import android.widget.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

/** USB Host CDC ACM; no root, Internet permission, WebView, or third-party drivers. */
public final class MainActivity extends Activity {
    private static final String PERMISSION="id.budakalit.usb.PERMISSION";
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private final ArrayList<UsbDevice> devices=new ArrayList<>();
    private UsbManager manager;
    private Spinner selector;
    private TextView log, state;
    private EditText command;
    private CheckBox verified;
    private Button connect,disconnect,send;
    private volatile boolean destroyed;
    private UsbDevice selected;
    // Only the worker touches connection/interface/endpoint fields.
    private UsbDeviceConnection conn;
    private UsbInterface control,data;
    private UsbEndpoint in,out;
    private int seq;
    private final BroadcastReceiver receiver=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent i){
            UsbDevice d=i.getParcelableExtra(UsbManager.EXTRA_DEVICE);
            if(PERMISSION.equals(i.getAction())){
                if(selected!=null && d!=null && selected.equals(d) && manager.hasPermission(d)
                        && i.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED,false)) open(d);
                else {selected=null;busy(false);append("Izin USB ditolak atau perangkat berubah.");}
            } else if(UsbManager.ACTION_USB_DEVICE_DETACHED.equals(i.getAction())){
                if(selected!=null&&selected.equals(d)) close();
                scan();
            }
        }
    };
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        manager=(UsbManager)getSystemService(USB_SERVICE);
        LinearLayout root=new LinearLayout(this);root.setOrientation(1);root.setPadding(16,24,16,16);
        root.setBackgroundColor(Color.rgb(10,28,22));
        TextView title=new TextView(this);title.setText("BudakAlit / USB I/O");title.setTextSize(24);title.setTextColor(0xffb3fbd1);root.addView(title);
        state=new TextView(this);state.setText("Terputus · RP2040 BA-USB1");root.addView(state);
        selector=new Spinner(this);root.addView(selector);
        LinearLayout row=new LinearLayout(this);root.addView(row);
        Button refresh=button("Cari USB");connect=button("Sambung");disconnect=button("Putus");
        row.addView(refresh);row.addView(connect);row.addView(disconnect);
        verified=new CheckBox(this);verified.setText("Wiring 3,3 V dan pin/bus firmware telah diperiksa");root.addView(verified);
        ScrollView scroll=new ScrollView(this);log=new TextView(this);log.setTypeface(Typeface.MONOSPACE);
        log.setTextColor(0xff8ce5ad);log.setTextIsSelectable(true);scroll.addView(log);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        TextView hint=new TextView(this);hint.setText("info · arm · safe · read 15 · pulse 15 100 · write 15 1\nadc 26 · pwm 15 50 · scan · i2c 0x76 00 1 · spi 9f000000");root.addView(hint);
        command=new EditText(this);command.setSingleLine();command.setHint("Perintah USB");root.addView(command);
        send=button("Kirim");root.addView(send);
        refresh.setOnClickListener(v->scan());connect.setOnClickListener(v->request());
        disconnect.setOnClickListener(v->close());
        send.setOnClickListener(v->{String s=command.getText().toString().trim();if(!s.isEmpty())execute(s);});
        setContentView(root);
        IntentFilter f=new IntentFilter(PERMISSION);f.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(receiver,f,Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(receiver,f);
        busy(false);scan();
    }
    private Button button(String text){Button b=new Button(this);b.setText(text);return b;}
    private void append(String s){if(destroyed)return;runOnUiThread(()->{
        if(destroyed)return;
        String t=log.getText()+"\n"+s;if(t.length()>16000)t=t.substring(t.length()-16000);log.setText(t);
        ((ScrollView)log.getParent()).post(()->((ScrollView)log.getParent()).fullScroll(View.FOCUS_DOWN));
    });}
    private void busy(boolean b){connect.setEnabled(!b&&selected==null);disconnect.setEnabled(!b&&selected!=null);send.setEnabled(!b&&selected!=null);}
    private void scan(){
        devices.clear();ArrayList<String> labels=new ArrayList<>();
        for(UsbDevice d:manager.getDeviceList().values()){
            boolean c=false,k=false;
            for(int j=0;j<d.getInterfaceCount();j++){
                UsbInterface u=d.getInterface(j);c|=u.getInterfaceClass()==UsbConstants.USB_CLASS_COMM&&u.getInterfaceSubclass()==2;
                k|=u.getInterfaceClass()==UsbConstants.USB_CLASS_CDC_DATA;
            }
            if(c&&k){devices.add(d);labels.add(String.format(Locale.ROOT,"%04X:%04X · %s",d.getVendorId(),d.getProductId(),d.getDeviceName()));}
        }
        selector.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,labels));
        if(devices.isEmpty())append("Tidak ada perangkat CDC ACM. Cek OTG, kabel data, dan firmware.");
    }
    private void request(){
        int i=selector.getSelectedItemPosition();if(i<0||i>=devices.size())return;
        selected=devices.get(i);busy(true);
        if(manager.hasPermission(selected))open(selected);
        else {
            Intent intent=new Intent(PERMISSION).setPackage(getPackageName());
            int flags=PendingIntent.FLAG_UPDATE_CURRENT;
            if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
            manager.requestPermission(selected,PendingIntent.getBroadcast(this,0,intent,flags));
        }
    }
    private void open(UsbDevice d){
        io.execute(()->{
            try{
                cleanup();
                for(int i=0;i<d.getInterfaceCount();i++){
                    UsbInterface u=d.getInterface(i);
                    if(u.getInterfaceClass()==UsbConstants.USB_CLASS_COMM&&u.getInterfaceSubclass()==2){
                        if(control!=null)throw new IOException("Multiple CDC ports not supported");control=u;
                    }
                    if(u.getInterfaceClass()==UsbConstants.USB_CLASS_CDC_DATA){
                        if(data!=null)throw new IOException("Multiple CDC ports not supported");data=u;
                        for(int k=0;k<u.getEndpointCount();k++){UsbEndpoint e=u.getEndpoint(k);if(e.getType()==UsbConstants.USB_ENDPOINT_XFER_BULK){
                            if(e.getDirection()==UsbConstants.USB_DIR_IN)in=e;else out=e;
                        }}
                    }
                }
                if(control==null||data==null||in==null||out==null)throw new IOException("CDC interfaces missing");
                conn=manager.openDevice(d);
                if(conn==null||!conn.claimInterface(control,true)||!conn.claimInterface(data,true))throw new IOException("USB claim failed");
                byte[] line={0x00,(byte)0xc2,1,0,0,0,8}; // 115200 8N1
                if(conn.controlTransfer(0x21,0x20,0,control.getId(),line,7,1000)!=7||
                   conn.controlTransfer(0x21,0x22,3,control.getId(),null,0,1000)<0)throw new IOException("CDC setup failed");
                if(!"BA-USB1".equals(new String(call(Protocol.HELLO,new byte[0]),StandardCharsets.US_ASCII)))throw new IOException("Not BA-USB1");
                runOnUiThread(()->{if(!destroyed){state.setText("Terhubung · BA-USB1");busy(false);append("HELLO OK · ARM manual.");}});
            }catch(Exception e){cleanup();runOnUiThread(()->{if(!destroyed){selected=null;state.setText("Terputus");busy(false);append(e.toString());}});}
        });
    }
    private byte[] call(int op,byte[] payload)throws IOException{
        if(conn==null)throw new IOException("USB not connected");
        seq=(seq+1)&255;
        byte[] pkt=Protocol.frame(op,seq,payload),rx=new byte[64];
        if(conn.bulkTransfer(out,pkt,64,1000)!=64)throw new IOException("Short USB write");
        int got=0;long until=SystemClock.elapsedRealtime()+2000;
        while(got<64&&SystemClock.elapsedRealtime()<until){
            int n=conn.bulkTransfer(in,rx,got,64-got,200);
            if(n>0)got+=n;
        }
        if(got!=64)throw new IOException("Response timeout");
        return Protocol.parse(rx,op,seq);
    }
    private void close(){
        busy(true);io.execute(()->{
            if(conn!=null)try{call(Protocol.SAFE,new byte[0]);}catch(Exception ignored){}
            cleanup();runOnUiThread(()->{if(!destroyed){selected=null;verified.setChecked(false);state.setText("Terputus");busy(false);}});
        });
    }
    private void cleanup(){
        if(conn!=null){if(data!=null)conn.releaseInterface(data);if(control!=null)conn.releaseInterface(control);conn.close();}
        conn=null;control=null;data=null;in=null;out=null;
    }
    private static int integer(String s,int max){int n=Integer.decode(s);if(n<0||n>max)throw new IllegalArgumentException("Range 0.."+max);return n;}
    private static byte[] bytes(int... a){byte[] b=new byte[a.length];for(int j=0;j<a.length;j++)b[j]=(byte)a[j];return b;}
    private static byte[] unhex(String s){if(s.length()%2!=0||!s.matches("[0-9a-fA-F]*"))throw new IllegalArgumentException("Hex");byte[] b=new byte[s.length()/2];for(int i=0;i<b.length;i++)b[i]=(byte)Integer.parseInt(s.substring(2*i,2*i+2),16);return b;}
    private static String hex(byte[] b){StringBuilder s=new StringBuilder();for(byte n:b)s.append(String.format(Locale.ROOT,"%02X ",n&255));return s.toString();}
    private void execute(String s){
        boolean confirmed=verified.isChecked();
        busy(true);append("> "+s);
        io.execute(()->{
            try{
                String[] a=s.split("\\s+");String op=a[0].toLowerCase(Locale.ROOT);byte[] result;
                if(!op.equals("info")&&!op.equals("safe")&&!confirmed)throw new IllegalArgumentException("Konfirmasi wiring dahulu");
                switch(op){
                    case "info":result=call(Protocol.HELLO,bytes());break;
                    case "safe":result=call(Protocol.SAFE,bytes());break;
                    case "arm":result=call(Protocol.ARM,bytes());break;
                    case "write":result=call(Protocol.WRITE,bytes(integer(a[1],28),integer(a[2],1)));break;
                    case "read":result=call(Protocol.READ,bytes(integer(a[1],28)));break;
                    case "adc":result=call(Protocol.ADC,bytes(integer(a[1],28)));break;
                    case "pwm":result=call(Protocol.PWM,bytes(integer(a[1],28),integer(a[2],100)));break;
                    case "pulse":int ms=integer(a[2],1000);result=call(Protocol.PULSE,bytes(integer(a[1],28),ms,ms>>8));break;
                    case "scan":
                        StringBuilder found=new StringBuilder();for(int j=8;j<=119;j++)if(call(Protocol.SCAN,bytes(j))[0]!=0)found.append(String.format(Locale.ROOT,"0x%02X ",j));
                        append("I2C: "+found);return;
                    case "i2c":
                        byte[] tx=unhex(a[2]);if(tx.length>53)throw new IllegalArgumentException("I2C length");
                        byte[] p=new byte[3+tx.length];p[0]=(byte)integer(a[1],119);p[1]=(byte)tx.length;p[2]=(byte)integer(a[3],55);
                        System.arraycopy(tx,0,p,3,tx.length);result=call(Protocol.I2C,p);break;
                    case "spi":result=call(Protocol.SPI,unhex(a[1]));break;
                    default:throw new IllegalArgumentException("Unknown command");
                }
                append(op.equals("info")?new String(result,StandardCharsets.US_ASCII):"OK "+hex(result));
            }catch(Exception e){append("ERR "+e.getMessage());}
            finally{runOnUiThread(()->{if(!destroyed)busy(false);});}
        });
    }
    @Override protected void onDestroy(){
        destroyed=true;unregisterReceiver(receiver);
        io.execute(()->{if(conn!=null)try{call(Protocol.SAFE,new byte[0]);}catch(Exception ignored){}cleanup();});io.shutdown();
        super.onDestroy();
    }
}
