package in.ayaan.optimus;

import java.nio.file.*;
import java.util.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

public final class NativeTest {
    static String pass="test only chai چائے 123";
    static void check(boolean pass){
        if(!pass)throw new AssertionError();
    }
    public static void main(String[] args) throws Exception {
        Notebook n=new Notebook(pass,null);
        StringBuilder result=new StringBuilder();
        JSONObject db=n.run(n.plan("task Revise Python && expense 45.25 tea && prepare my week"),false,result);
        check(n.db.getJSONArray("items").length()==0);
        check(db.getJSONArray("items").length()==2 && result.toString().contains("Revise Python"));
        check(Notebook.summary(db,"budget").contains("45.25"));
        n.db=db;
        for(String input:new String[]{"task one && expense -1 invalid","task x && pay 10","note otp 1234","card missing","a &&"}){
            try{n.plan(input);throw new AssertionError();}catch(IllegalArgumentException expected){}
        }
        List<Notebook.Step> plan=n.plan("zirconium recap");
        check(plan.get(0).type.equals("note"));
        plan.get(0).type="habit";
        n.db=n.run(plan,true,result);
        check(n.predict("zirconium recap").equals("habit"));
        n.db=n.edit(n.db.getJSONArray("items").getJSONObject(0).getString("id"),"Forget");
        check(n.predict("zirconium recap").equals("note"));
        check(!n.db.toString().contains("zirconium"));
        n.db=n.run(n.plan("yaad rakho chai && یاد رکھو چائے && card tuple | immutable"),true,result);
        check(Notebook.search(n.db,"چائے").size()==1);
        String id=n.db.getJSONArray("items").getJSONObject(0).getString("id");
        n.db=n.edit(id,"Got it");
        check(Notebook.summary(n.db,"review").contains("No cards due"));
        Assistant ai=new Assistant(Files.newInputStream(Paths.get("web/weights.js")));
        check(ai.answer(n.db,"what should I do today?",true).contains("Revise Python"));
        check(ai.answer(n.db,"How much have I spent?",true).contains("45.25"));
        check(ai.answer(n.db,"hello",false).startsWith("Hi."));
        check(ai.answer(n.db,"remember chaai",false).contains("chai"));
        check(ai.classify("what is the weather today").equals("weather"));
        try{Assistant.check("my OTP 123456");throw new AssertionError();}catch(IllegalArgumentException expected){}
        String raw=n.seal(n.db);
        check(!raw.contains("Revise Python"));
        check(!raw.equals(n.seal(n.db)));
        check(new Notebook(pass,raw).db.getJSONArray("items").length()==5);
        try{new Notebook(pass+"x",raw);throw new AssertionError();}catch(javax.crypto.AEADBadTagException expected){}
        Files.write(Paths.get(args[0],"native.json"),raw.getBytes(UTF_8));
        if(args.length>1) {
            String other=new String(Files.readAllBytes(Paths.get(args[0],"web.json")),UTF_8);
            Notebook web=new Notebook(pass,other);
            check(Notebook.search(web.db,"laptop").size()==1);
            check(Notebook.search(web.db,"چائے").size()==1);
            System.out.println("Imported desktop backup and verified both devices' entries.");
        }
        System.out.println("Android core checks passed.");
    }
}
