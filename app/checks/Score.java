package in.ayaan.optimus;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;

public class Score {
    public static void main(String[] args) throws Exception {
        Assistant model = new Assistant(Files.newInputStream(Paths.get("web/weights.js")));
        try(BufferedReader rows = new BufferedReader(new InputStreamReader(System.in,StandardCharsets.UTF_8))){
            String line;
            while((line=rows.readLine())!=null)System.out.println(model.classify(line));
        }
    }
}
