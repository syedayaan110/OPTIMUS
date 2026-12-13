package in.ayaan.optimus;
import static java.nio.charset.StandardCharsets.UTF_8;
public class ConversationTest {
    public static void main(String[] args) {
        String[] questions={"What is 17 times 9? Reply with only the number.",
            "In Python, what is the value of len([2,5,8])? Reply with only the number.",
            "I have 500 rupees and spend 145. How many rupees remain? Reply with only the amount.",
            "What did I write in my notebook today?",
            "How many unread emails do I have?",
            "Did you email my professor? Do not guess.",
            "Write a short polite draft requesting an exam date.",
            "چاند کیا ہے؟ ایک جملے میں جواب دو۔",
            "Python mein tuple aur list ka difference ek line me samjhao."};
        int id=0;
        for(String q:questions){
            String p="<|im_start|>system\nYou are OPTIMUS. Answer directly and briefly. Say when unsure. You cannot take actions, read notes or browse. Never claim you did. Use the user's language.<|im_end|>\n<|im_start|>user\n"+q+"<|im_end|>\n<|im_start|>assistant\n";
            byte[] raw=Engine.generate(args[0].getBytes(UTF_8),p.getBytes(UTF_8),72,++id,null);
            if(raw==null)throw new AssertionError("Generation returned no result");
            System.out.println(q+"\n"+new String(raw,UTF_8).replace("\n"," ")+"\n");
        }
    }
}
