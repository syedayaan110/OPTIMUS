package in.ayaan.optimus;

import android.content.Context;
import java.io.*;
import java.security.*;
import java.util.*;
import static java.nio.charset.StandardCharsets.UTF_8;

final class LocalAssets {
    // Bundled files only. Never accept a model path or a URL from a prompt.
    static final long MODEL_BYTES=1886997792L;
    static final String MODEL_HASH="0f16e5ebc31514dbdb0e0c736ed6d28c2b086de689afb0f1ab1f7a2ad2eff43e";
    interface Progress {void percent(int value);}
    private static boolean verified;
    static byte[] model(Context c)throws Exception{return model(c,n->{});}
    private static String transfer(InputStream input,FileOutputStream output,Progress progress)throws Exception{
        MessageDigest digest=MessageDigest.getInstance("SHA-256");
        byte[] block=new byte[524288];
        long total=0;int last=-1,n;
        while((n=input.read(block))!=-1){
            if(Thread.currentThread().isInterrupted())throw new InterruptedIOException();
            if(output!=null)output.write(block,0,n);
            digest.update(block,0,n);total+=n;
            int percent=(int)(total*100/MODEL_BYTES);
            if(percent!=last){progress.percent(percent);last=percent;}
        }
        if(total!=MODEL_BYTES)throw new IOException("Unexpected model size");
        return String.format(Locale.ROOT,"%064x",new java.math.BigInteger(1,digest.digest()));
    }
    static synchronized byte[] model(Context c,Progress progress)throws Exception{
        File root=c.getNoBackupFilesDir();
        File out=new File(root,"qwen3-4b-0f16e5eb.gguf");
        if(out.length()!=MODEL_BYTES)verified=false;
        if(!verified&&out.length()==MODEL_BYTES){
            try(InputStream in=new FileInputStream(out)){
                verified=MODEL_HASH.equals(transfer(in,null,progress));
            }
        }
        if(!verified){
            File part=new File(root,"qwen3.tmp");
            if(part.exists()&&!part.delete())throw new IOException("Cannot restart extraction");
            if(root.getUsableSpace()<MODEL_BYTES+180000000L)throw new EOFException("Storage");
            try{
                try(InputStream in=c.getAssets().open("qwen.gguf",android.content.res.AssetManager.ACCESS_STREAMING);
                    FileOutputStream file=new FileOutputStream(part)){
                    if(!MODEL_HASH.equals(transfer(in,file,progress)))throw new IOException("Wrong model");
                    file.getFD().sync();
                }
                if(Thread.currentThread().isInterrupted()||!part.renameTo(out))throw new IOException();
                verified=true;
            }finally{part.delete();}
        }
        return out.getAbsolutePath().getBytes(UTF_8);
    }
    static byte[] voice(Context c)throws Exception{
        File out=new File(c.getNoBackupFilesDir(),"vosk-us-015");
        File done=new File(out,"complete");
        if(!done.exists()){
            copy(c,"wake",out);
            if(!done.createNewFile())throw new IOException();
        }
        return out.getAbsolutePath().getBytes(UTF_8);
    }
    private static void copy(Context c,String name,File target)throws Exception{
        String[] files=c.getAssets().list(name);
        if(files==null)throw new IOException();
        if(files.length>0) {
            if(!target.isDirectory()&&!target.mkdirs())throw new IOException();
            for(String f:files)copy(c,name+"/"+f,new File(target,f));
        } else {
            try(InputStream in=c.getAssets().open(name);FileOutputStream out=new FileOutputStream(target)){
                int n;byte[] data=new byte[65536];
                while((n=in.read(data))>0)out.write(data,0,n);
            }
        }
    }
}
