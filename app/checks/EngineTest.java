package in.ayaan.optimus;

import java.nio.file.*;
import java.nio.*;
import static java.nio.charset.StandardCharsets.UTF_8;
public class EngineTest {
    public static void main(String[] args) throws Exception {
        byte[] path=args[0].getBytes(UTF_8);
        byte[] prompt=("<|im_start|>system\nAnswer the question in just two words.<|im_end|>\n"+
            "<|im_start|>user\nWhat is the capital of India?<|im_end|>\n<|im_start|>assistant\n").getBytes(UTF_8);
        byte[] reply=Engine.generate(path,prompt,16,1,b->{});
        if(reply==null)throw new AssertionError("Inference failed");
        String answer=new String(reply,UTF_8);
        System.out.println("Model: "+answer);
        if(!answer.toLowerCase().contains("delhi"))throw new AssertionError();
        if(Engine.generate(path,prompt,32,2,b->Engine.cancel(2))!=null)throw new AssertionError("Cancel failed");
        System.out.println("Mid-generation cancellation passed.");
        long ear=Engine.openEar(args[1].getBytes(UTF_8));
        if(ear==0)throw new AssertionError("No listener");
        try{
            short[] chunk=new short[1600]; StringBuilder heard=new StringBuilder();
            for(int i=0;i<24;i++)if(Engine.hear(ear,chunk,chunk.length)!=null)throw new AssertionError("Silence");
            byte[] raw=Files.readAllBytes(Paths.get(args[2]));
            ShortBuffer data=ByteBuffer.allocate(raw.length+96000).order(ByteOrder.LITTLE_ENDIAN).put(raw).rewind().asShortBuffer();
            while(data.remaining()>=chunk.length){
                data.get(chunk);
                String s=Engine.hear(ear,chunk,chunk.length);
                if(s!=null)heard.append(s);
            }
            System.out.println("Wake audio: "+heard);
            if(!heard.toString().contains("hey optimus"))throw new AssertionError();
        }finally{Engine.closeEar(ear);}
    }
}
