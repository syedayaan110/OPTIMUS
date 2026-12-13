package in.ayaan.optimus;

import android.content.Context;
import java.io.*;
import java.security.*;
import java.util.*;
import static java.nio.charset.StandardCharsets.UTF_8;

final class LocalAssets {
    // Bundled files only. Never accept a model path or a URL from a prompt.
    static byte[] model(Context c) throws Exception {
        File root=c.getNoBackupFilesDir();
        File out=new File(root,"qwen-74a4da8c.gguf");
        if(out.length()!=491400032L) {
            if(root.getUsableSpace()<600000000L)throw new IOException();
            File part=new File(root,"qwen.tmp");
            MessageDigest hash=MessageDigest.getInstance("SHA-256");
            try {
                try(InputStream in=c.getAssets().open("qwen.gguf");
                    FileOutputStream file=new FileOutputStream(part)) {
                    byte[] block=new byte[262144];int count;
                    while((count=in.read(block))>0){
                        if(Thread.currentThread().isInterrupted())throw new InterruptedIOException();
                        file.write(block,0,count);hash.update(block,0,count);
                    }
                    file.getFD().sync();
                }
                if(!Arrays.equals(hash.digest(),new java.math.BigInteger(
                    "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",16).toByteArray())
                    ||!part.renameTo(out))throw new IOException();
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
