package in.ayaan.optimus;

/** Qwen3 non-thinking template. The model receives no vault data or tools. */
final class Chat {
    static boolean online(String q){
        String s=q.toLowerCase(java.util.Locale.ROOT);
        return s.matches("(?s).*(\\b(latest|current|currently|recent|today|right now|live news|abhi|aaj|who won|price|weather|verify|research|search online|web search|sources|official docs|fact[- ]?check)\\b|تازہ|آج).*")
            && !s.matches("(?s).*\\b(offline|no web|do not search|don't search|draft|write)\\b.*");
    }
    static String plain(String value){
        return value.replace("<|","< |").replace("|>","| >");
    }
    private static String clip(String text, int limit){
        int end=Math.min(text.length(),limit);
        if(end>0 && Character.isHighSurrogate(text.charAt(end-1)))end--;
        return plain(text.substring(0,end));
    }
    static String turn(String question,String reply){
        return "<|im_start|>user\n"+clip(question,120)+"<|im_end|>\n"+
               "<|im_start|>assistant\n"+clip(reply,180)+"<|im_end|>\n";
    }
    static String prompt(String question,String previous){
        return "<|im_start|>system\nYou are OPTIMUS. Answer directly and briefly in the user's language. "+
            "Admit uncertainty. You cannot access the internet, notes, apps or device controls. Never claim you took an action.<|im_end|>\n"+
            previous+"<|im_start|>user\n"+plain(question)+"<|im_end|>\n"+
            "<|im_start|>assistant\n<think>\n\n</think>\n\n";
    }
}
