package in.ayaan.optimus;

import java.nio.ByteBuffer;
import java.security.SecureRandom;
import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** OPT1 portable chat. No notebook records or secrets from settings. */
final class Transfer {
    static final int LIMIT=1500032;
    private static final int MAGIC=0x4f505431;
    private static byte[] crypt(int mode,String password,byte[] salt,byte[] iv,byte[] data)throws Exception{
        if(password.length()<12||password.length()>180)throw new IllegalArgumentException();
        PBEKeySpec spec=new PBEKeySpec(password.toCharArray(),salt,600000,256);
        try{
            SecretKeySpec key=new SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(),"AES");
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(mode,key,new GCMParameterSpec(128,iv));
            return cipher.doFinal(data);
        }finally{spec.clearPassword();}
    }
    static byte[] pack(String question,String answer,String password)throws Exception{
        byte[] salt=new byte[16],iv=new byte[12];
        SecureRandom rng=new SecureRandom();
        rng.nextBytes(salt);rng.nextBytes(iv);
        JSONArray messages=new JSONArray();
        messages.put(new JSONObject().put("role","user").put("content",question));
        messages.put(new JSONObject().put("role","assistant").put("content",answer.substring(0,Math.min(12000,answer.length()))));
        byte[] sealed=crypt(Cipher.ENCRYPT_MODE,password,salt,iv,messages.toString().getBytes(UTF_8));
        return ByteBuffer.allocate(32+sealed.length).putInt(MAGIC).put(salt).put(iv).put(sealed).array();
    }
    static String[] unpack(byte[] data,String password)throws Exception{
        if(data.length<48||data.length>LIMIT)throw new IllegalArgumentException();
        ByteBuffer buf=ByteBuffer.wrap(data);
        if(buf.getInt()!=MAGIC)throw new IllegalArgumentException();
        byte[] salt=new byte[16],iv=new byte[12],sealed=new byte[data.length-32];
        buf.get(salt).get(iv).get(sealed);
        JSONArray messages=new JSONArray(new String(crypt(Cipher.DECRYPT_MODE,password,salt,iv,sealed),UTF_8));
        if(messages.length()>100)throw new IllegalArgumentException();
        String q=null;
        String[] last=null;
        for(int i=0;i<messages.length();i++){
            JSONObject m=messages.getJSONObject(i);
            String value=m.getString("content");
            if(value.length()>12000)throw new IllegalArgumentException();
            switch(m.getString("role")){
                case "user": q=value;break;
                case "assistant": if(q!=null){last=new String[]{q,value};q=null;}break;
                default: throw new IllegalArgumentException();
            }
        }
        if(last==null)throw new IllegalArgumentException();
        return last;
    }
}
