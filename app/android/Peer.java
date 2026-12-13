package in.ayaan.optimus;

import java.io.*;
import java.net.*;
import java.util.*;
import org.json.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** One peer for an explicitly paired, unlocked session. No discovery, credentials or plaintext on disk. */
final class Peer implements AutoCloseable {
    private static final int MAX=2250028;
    private final InetAddress address;
    private final SecretKey key;
    private volatile Socket link;
    private volatile boolean closed;
    static String hex(byte[] data){
        StringBuilder s=new StringBuilder();
        for(byte b:data)s.append(Integer.toHexString(256+(b&255)).substring(1));
        return s.toString();
    }
    Peer(String host,String code)throws Exception{
        this(parse(host),code);
    }
    private static InetAddress parse(String host)throws Exception{
        if(!host.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}"))throw new IllegalArgumentException();
        InetAddress ip=InetAddress.getByName(host);
        if(!ip.isSiteLocalAddress()||!ip.getHostAddress().equals(host))throw new IllegalArgumentException();
        return ip;
    }
    Peer(InetAddress host,String code){
        address=host;
        String raw=code.replace(" ","").replace("-","");
        if(!raw.matches("[0-9a-fA-F]{32}"))throw new IllegalArgumentException();
        byte[] keyBytes=new byte[16];
        for(int i=0;i<16;i++)keyBytes[i]=(byte)Integer.parseInt(raw.substring(i*2,i*2+2),16);
        key=new SecretKeySpec(keyBytes,"AES");
        Arrays.fill(keyBytes,(byte)0);
    }
    public void close(){closed=true;interruptTransfer();}
    void interruptTransfer(){Socket socket=link;if(socket!=null)try{socket.close();}catch(IOException ignored){}}
    private byte[] crypt(int op,byte[] iv,String binding,byte[] data)throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(op,key,new GCMParameterSpec(128,iv));
        cipher.updateAAD(binding.getBytes(UTF_8));
        return cipher.doFinal(data);
    }
    JSONObject exchange(JSONObject state)throws Exception{
        byte[] data=new JSONObject().put("v",1).put("items",state.getJSONArray("items"))
            .put("removed",removed(state)).toString().getBytes(UTF_8);
        if(data.length>MAX-28)throw new IOException();
        try(Socket socket=new Socket()){
            link=socket;if(closed)throw new IOException();
            socket.connect(new InetSocketAddress(address,38764),4000);
            socket.setSoTimeout(12000);
            DataInputStream in=new DataInputStream(socket.getInputStream());
            DataOutputStream out=new DataOutputStream(socket.getOutputStream());
            byte[] challenge=new byte[16];in.readFully(challenge);
            byte[] iv=Notebook.randomBytes(12);
            byte[] packet=crypt(Cipher.ENCRYPT_MODE,iv,"OPT4-Q-"+hex(challenge),data);
            out.writeInt(12+packet.length);out.write(iv);out.write(packet);out.flush();
            int size=in.readInt();
            if(size<28||size>MAX)throw new IOException();
            byte[] responseIv=new byte[12];in.readFully(responseIv);
            byte[] response=new byte[size-12];in.readFully(response);
            if(closed)throw new IOException();
            byte[] body=crypt(Cipher.DECRYPT_MODE,responseIv,"OPT4-R-"+hex(challenge)+hex(iv),response);
            return new JSONObject(new String(body,UTF_8));
        }finally{link=null;}
    }
    private static JSONArray removed(JSONObject s){return s.optJSONArray("removed")==null?new JSONArray():s.optJSONArray("removed");}
    private static Map<String,JSONObject> index(JSONObject state)throws Exception{
        Map<String,JSONObject> items=new LinkedHashMap<>();
        JSONArray list=state.getJSONArray("items");
        for(int i=0;i<list.length();i++) {
            JSONObject e=list.getJSONObject(i);
            items.put(e.getString("id"),e);
        }
        return items;
    }
    private static Set<String> markers(JSONArray source)throws Exception {
        Set<String> keys=new TreeSet<>();
        for(int i=0;i<source.length();i++){
            String key=source.getString(i);
            if(!key.matches("[0-9a-f]{24}"))throw new IOException();
            keys.add(key);
        }
        return keys;
    }
    static void stamp(JSONObject before,JSONObject next)throws Exception{
        Map<String,JSONObject> old=index(before);
        Set<String> deleted=markers(removed(before));
        for(JSONObject entry:index(next).values()) {
            JSONObject prev=old.remove(entry.getString("id"));
            if(prev==null||!entry.toString().equals(prev.toString())){
                entry.put("rev",prev==null?1:prev.optLong("rev")+1);
                entry.put("tie",hex(Notebook.randomBytes(8)));
            }
        }
        deleted.addAll(old.keySet());next.put("removed",new JSONArray(deleted));
    }
    static JSONObject merge(JSONObject local,JSONObject peer)throws Exception{
        if(peer.getInt("v")!=1)throw new IOException();
        Notebook.validate(new JSONObject().put("version",1).put("items",peer.getJSONArray("items"))
            .put("training",new JSONArray()).put("audit",new JSONArray()));
        Map<String,JSONObject> items=index(local);
        Set<String> deleted=markers(removed(local));
        boolean changed=deleted.addAll(markers(peer.getJSONArray("removed")));
        for(JSONObject entry:index(peer).values()){
            String key=entry.getString("id");
            long rev=entry.optLong("rev");
            if(entry.has("rev")?(rev<1||rev>1000000000||!entry.optString("tie").matches("[0-9a-f]{16}")):entry.has("tie"))
                throw new IOException();
            if(deleted.contains(key))continue;
            JSONObject p=items.get(key);
            if(p==null||rev>p.optLong("rev")||(rev==p.optLong("rev")&&entry.optString("tie").compareTo(p.optString("tie"))>0)){
                items.put(key,entry);changed=true;
            }
        }
        for(String key:deleted)if(items.remove(key)!=null)changed=true;
        if(!changed)return local;
        List<JSONObject> rows=new ArrayList<>(items.values());
        Collections.sort(rows,(a,b)->{
            int order=Long.compare(b.optLong("at"),a.optLong("at"));
            return order==0?a.optString("id").compareTo(b.optString("id")):order;
        });
        JSONObject result=new JSONObject(local.toString()).put("items",new JSONArray(rows)).put("removed",new JSONArray(deleted));
        JSONArray labels=result.getJSONArray("training");
        for(int i=labels.length()-1;i>=0;i--)if(deleted.contains(labels.getJSONObject(i).getString("id")))labels.remove(i);
        Notebook.audit(result,"Device sync");Notebook.validate(result);
        return result;
    }
}
