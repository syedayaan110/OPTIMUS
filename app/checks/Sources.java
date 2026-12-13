package in.ayaan.optimus;

import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class Sources {
    private static JSONObject read(String name)throws Exception{
        return new JSONObject(new String(Files.readAllBytes(Paths.get(name)),StandardCharsets.UTF_8));
    }
    public static void main(String[] args)throws Exception{
        String wiki=Assistant.wiki(read(args[0]),3);
        String works=Assistant.papers(read(args[1]));
        if(!wiki.contains("https://en.wikipedia.org/?curid=")||!works.contains("https://doi.org/"))throw new AssertionError();
        System.out.println("Android source parsing and citation links passed.");
    }
}
