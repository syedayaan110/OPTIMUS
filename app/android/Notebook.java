package in.ayaan.optimus;

import java.util.*;
import java.util.regex.*;
import java.text.Normalizer;
import java.math.BigDecimal;
import java.time.*;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Platform independent. Encrypted backups interoperate with web/vault.js. */
final class Notebook {
    static final int MAX=3000000;
    private static final SecureRandom random=new SecureRandom();
    private final SecretKey key;
    private final byte[] salt;
    JSONObject db;
    static final String[] categories={"task","note","memory","draft","habit"};
    static final String[] corpus={
        "finish my lab submit the report revise maths need to call buy groceries assignment karna hai کام مکمل کرو",
        "lecture notes project idea write this down quick note aaj ka lecture نوٹ لکھو",
        "my favourite colour I prefer tea my name is remember that mujhe pasand hai میرا نام",
        "dear professor please accept my application hi team thank you sir kal جناب محترم",
        "daily workout daily reading gym streak walk every morning roz padhna روزانہ"
    };
    static byte[] randomBytes(int length){
        byte[] bytes=new byte[length];
        random.nextBytes(bytes);
        return bytes;
    }
    static String enc(byte[] bytes){return Base64.getEncoder().encodeToString(bytes);}
    static byte[] dec(String text){return Base64.getDecoder().decode(text);}
    static String day(long time){
        return Instant.ofEpochMilli(time).atOffset(ZoneOffset.ofHoursMinutes(5,30)).toLocalDate().toString();
    }
    static String today(){return day(System.currentTimeMillis());}
    static String money(long cents){return "₹"+BigDecimal.valueOf(cents,2).toPlainString();}
    static boolean category(String type){return Arrays.asList(categories).contains(type);}
    static void require(boolean ok,String error){
        if(!ok) throw new IllegalArgumentException(error);
    }
    private byte[] crypt(int mode,byte[] nonce,byte[] data) throws Exception {
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(mode,key,new GCMParameterSpec(128,nonce));
        return c.doFinal(data);
    }
    Notebook(String password,String raw) throws Exception {
        require(password.length()>=12 && password.length()<=256,"Use a passphrase of 12–256 characters.");
        require(raw==null || raw.length()<=MAX,"Oversized backup.");
        JSONObject envelope=raw==null?null:new JSONObject(raw);
        salt=envelope==null ? randomBytes(16):dec(envelope.getString("salt"));
        require(salt.length==16,"Invalid backup.");
        PBEKeySpec spec=new PBEKeySpec(password.toCharArray(),salt,600000,256);
        try {
            key=new SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(),"AES");
        } finally {spec.clearPassword();}
        if(envelope==null) {
            db=new JSONObject().put("version",1).put("items",new JSONArray()).put("audit",new JSONArray()).put("training",new JSONArray());
        } else {
            byte[] iv=dec(envelope.getString("iv"));
            require(envelope.getInt("v")==1 && iv.length==12,"Unsupported backup.");
            db=new JSONObject(new String(crypt(Cipher.DECRYPT_MODE,iv,dec(envelope.getString("data"))),UTF_8));
            validate(db);
        }
    }
    static void validate(JSONObject state) throws Exception {
        require(state.getInt("version")==1,"Unknown format.");
        Set<String> ids=new HashSet<>();
        JSONArray items=state.getJSONArray("items");
        for(int i=0;i<items.length();i++) {
            JSONObject e=items.getJSONObject(i);
            String k=e.getString("type"),id=e.getString("id");
            require(id.matches("[0-9a-f]{24}") && ids.add(id) && e.getString("text").length()<=1000 &&
                e.getLong("at")>=0 && (category(k)||k.equals("card")||k.equals("expense")),"Invalid entry.");
            if(k.equals("card")) require(e.getString("answer").length()<=1000 && e.getLong("due")>=0 &&
                e.getInt("level")>=0 && e.getInt("level")<=6,"Invalid card.");
            if(k.equals("expense")) require(e.getLong("cost")>0 && e.getLong("cost")<=10000000000L,"Invalid amount.");
        }
        JSONArray examples=state.getJSONArray("training"),audit=state.getJSONArray("audit");
        require(examples.length()<=500 && audit.length()<=500,"Invalid history.");
        for(int i=0;i<examples.length();i++){
            JSONObject row=examples.getJSONObject(i);
            require(ids.contains(row.getString("id")) && category(row.getString("type")) &&
                row.getString("text").length()<=1000,"Invalid training record.");
        }
        for(int i=0;i<audit.length();i++){
            JSONObject a=audit.getJSONObject(i);
            require(a.getLong("at")>=0 && a.getString("event").length()<128,"Invalid event.");
        }
    }
    String seal(JSONObject state) throws Exception {
        validate(state);
        byte[] iv=randomBytes(12);
        String raw=new JSONObject().put("v",1).put("salt",enc(salt)).put("iv",enc(iv))
            .put("data",enc(crypt(Cipher.ENCRYPT_MODE,iv,state.toString().getBytes(UTF_8)))).toString();
        require(raw.length()<=MAX,"Notebook full. Export a backup before removing old entries.");
        return raw;
    }
    static String normalize(String value){
        return Normalizer.normalize(value,Normalizer.Form.NFKC).toLowerCase(Locale.ROOT).trim().replaceAll("\\s+"," ");
    }
    static final Pattern token=Pattern.compile("[\\p{L}\\p{M}\\p{N}]+");
    static List<String> words(String text){
        List<String> result=new ArrayList<>();
        Matcher m=token.matcher(normalize(text));
        while(m.find()) result.add(m.group());
        return result;
    }
    String predict(String input) throws Exception {
        Set<String> vocab=new HashSet<>();
        List<Map<String,Integer>> counts=new ArrayList<>();
        int[] totals=new int[categories.length];
        JSONArray train=db.getJSONArray("training");
        for(int i=0;i<categories.length;i++){
            Map<String,Integer> freq=new HashMap<>();
            List<String> row=words(corpus[i]);
            for(int j=0;j<train.length();j++){
                JSONObject e=train.getJSONObject(j);
                if(categories[i].equals(e.getString("type"))) row.addAll(words(e.getString("text")));
            }
            totals[i]=row.size();
            for(String w:row){vocab.add(w);freq.put(w,freq.getOrDefault(w,0)+1);}
            counts.add(freq);
        }
        List<String> query=words(input);
        query.retainAll(vocab);
        if(query.isEmpty()) return "note";
        double best=Double.NEGATIVE_INFINITY;
        String chosen="note";
        for(int i=0;i<categories.length;i++){
            double score=0;
            for(String w:query) score+=Math.log((counts.get(i).getOrDefault(w,0)+1.0)/(totals[i]+vocab.size()));
            if(score>best){best=score;chosen=categories[i];}
        }
        return chosen;
    }
    static final String[] commands={
        "task|todo|kaam|کام","note|نوٹ","memory|remember|yaad rakho|یاد رکھو",
        "expense|spent|kharcha|خرچ","draft|مسودہ","find|dhundo|recall|تلاش",
        "habit","card","brief|morning brief","week|prepare my week","tasks","review","budget"
    };
    static final Pattern sensitive=Pattern.compile("\\b(otp|password|passcode|passphrase|pin|cvv|secret|token|api[ _-]?key|one[ -]?time code|captcha|biometric)\\b|(?:sk-|ghp_)[\\w-]{8,}|-----begin [a-z ]*private key|(?:\\d[ -]?){13,19}|پاس ورڈ");
    static final class Step {
        String type,text,answer,proposed;
        long cost;
        String describe(){return (cost>0?money(cost)+" · ":"")+text+(answer==null?"":" → "+answer);}
    }
    List<Step> plan(String input) throws Exception {
        String[] parts=input.split("&&",-1);
        require(parts.length<=8,"At most eight steps.");
        List<Step> out=new ArrayList<>();
        for(String raw:parts){
            String t=raw.trim().replaceAll("\\s+"," ");
            String lower=normalize(t);
            require(t.length()>0 && t.length()<=1000,"Enter 1–1,000 characters per step.");
            require(!sensitive.matcher(lower).find(),"Keep passwords, credentials and codes outside this notebook.");
            require(!lower.matches("^(send|delete|pay|install|run|execute|transfer|open|call|post|push|email|sms|submit form|بھیجو)( .*)?$"),
                "Complete that action in its own app. Use draft to prepare text here.");
            Step step=new Step();
            outer:for(String group:commands){
                String[] aliases=group.split("\\|");
                for(String alias:aliases) if(lower.equals(alias)||lower.startsWith(alias+" ")){
                    step.type=aliases[0];
                    step.text=t.length()<=alias.length()?"":t.substring(alias.length()).trim();
                    break outer;
                }
            }
            if(step.type==null){step.type=step.proposed=predict(t);step.text=t;}
            if(step.type.matches("brief|week|tasks|review|budget")) require(step.text.isEmpty(),"Use that command on its own.");
            else require(!step.text.isEmpty(),"Add a description.");
            if(step.type.equals("expense")){
                Matcher m=Pattern.compile("^₹?(\\d{1,9}(?:\\.\\d{1,2})?) (.+)$").matcher(step.text);
                require(m.matches(),"Try expense 45 tea.");
                step.cost=new BigDecimal(m.group(1)).movePointRight(2).longValueExact();
                require(step.cost>0 && step.cost<=10000000000L,"Enter a positive amount up to ₹100,000,000.");
                step.text=m.group(2);
            }
            if(step.type.equals("card")){
                String[] pair=step.text.split("\\|",-1);
                require(pair.length==2 && !pair[0].trim().isEmpty() && !pair[1].trim().isEmpty(),"Try card question | answer.");
                step.text=pair[0].trim();step.answer=pair[1].trim();
            }
            out.add(step);
        }
        return out;
    }
    static void prepend(JSONObject state,String field,JSONObject entry,int limit) throws Exception {
        JSONArray old=state.getJSONArray(field),fresh=new JSONArray().put(entry);
        for(int i=0;i<old.length() && i<limit-1;i++) fresh.put(old.get(i));
        state.put(field,fresh);
    }
    static void audit(JSONObject state,String event) throws Exception {
        prepend(state,"audit",new JSONObject().put("event",event).put("at",System.currentTimeMillis()),500);
    }
    static String line(JSONObject e){
        return (e.has("cost")?money(e.optLong("cost"))+" · ":"")+e.optString("text");
    }
    static List<JSONObject> search(JSONObject state,String query) throws Exception {
        Set<String> q=new HashSet<>(words(query));
        JSONArray items=state.getJSONArray("items");
        List<JSONObject> found=new ArrayList<>();
        Map<String,Integer> hits=new HashMap<>();
        Map<JSONObject,Set<String>> matches=new HashMap<>();
        for(int i=0;i<items.length();i++){
            JSONObject e=items.getJSONObject(i);
            if(query.trim().isEmpty()){found.add(e);continue;}
            Set<String> ws=new HashSet<>(words(e.optString("text")+" "+e.optString("answer","")));
            ws.retainAll(q);
            if(ws.isEmpty())continue;
            for(String w:ws)hits.put(w,hits.getOrDefault(w,0)+1);
            matches.put(e,ws);found.add(e);
        }
        if(!matches.isEmpty()){
            Map<JSONObject,Double> scores=new HashMap<>();
            for(JSONObject e:found){
                double score=0;
                for(String w:matches.get(e))score+=Math.log(1+(items.length()+1.0)/(hits.get(w)+1.0));
                scores.put(e,score);
            }
            Collections.sort(found,(a,b)->Double.compare(scores.get(b),scores.get(a)));
        }
        return found;
    }
    static String summary(JSONObject state,String kind) throws Exception {
        List<String> tasks=new ArrayList<>(),cards=new ArrayList<>();
        long cost=0,now=System.currentTimeMillis();
        String month=day(now).substring(0,7);
        for(JSONObject e:search(state,"")){
            String k=e.optString("type");
            if(k.equals("task")&&!e.optBoolean("done"))tasks.add(line(e));
            if(k.equals("card")&&e.optLong("due")<=now)cards.add(line(e));
            if(k.equals("expense")&&day(e.optLong("at")).startsWith(month))cost+=e.optLong("cost");
        }
        Collections.reverse(tasks);
        if(kind.equals("budget"))return month+" · "+money(cost)+" spent";
        if(kind.equals("review"))return cards.isEmpty()?"No cards due.":String.join("\n",cards);
        if(kind.equals("tasks"))return tasks.isEmpty()?"No open tasks.":String.join("\n",tasks);
        if(kind.equals("week")){
            if(tasks.isEmpty())return "Add a task to plan your week.";
            StringBuilder week=new StringBuilder("Next seven days");
            for(int i=0;i<tasks.size();i++)week.append("\n").append(day(now+i%7*86400000L)).append("  ").append(tasks.get(i));
            return week.toString();
        }
        return tasks.size()+" open · "+cards.size()+" cards due\n"+money(cost)+" spent this month";
    }
    JSONObject run(List<Step> plan,boolean learn,StringBuilder result) throws Exception {
        JSONObject state=new JSONObject(db.toString());
        for(Step step:plan){
            String k=step.type;
            if(k.equals("find")){
                List<JSONObject> hits=search(state,step.text);
                if(hits.isEmpty())result.append("No matching entries.");
                for(JSONObject e:hits.subList(0,Math.min(hits.size(),8)))
                    result.append(day(e.optLong("at"))+" · "+e.optString("type")+" · "+line(e)+"\n");
            } else if(k.matches("brief|week|tasks|review|budget")) result.append(summary(state,k));
            else {
                String id=UUID.randomUUID().toString().replace("-","").substring(0,24);
                long now=System.currentTimeMillis();
                JSONObject e=new JSONObject().put("id",id).put("at",now).put("type",k).put("text",step.text);
                if(k.equals("card"))e.put("answer",step.answer).put("due",now).put("level",0);
                if(k.equals("expense"))e.put("cost",step.cost);
                prepend(state,"items",e,Integer.MAX_VALUE);
                if(learn&&category(k))prepend(state,"training",new JSONObject().put("id",id).put("type",k)
                    .put("at",now).put("text",step.text).put("proposed",step.proposed),500);
                result.append("Saved "+k+" · "+line(e));
            }
            audit(state,k);
            result.append("\n\n");
        }
        validate(state);
        return state;
    }
    JSONObject edit(String id,String op) throws Exception {
        JSONObject state=new JSONObject(db.toString());
        JSONArray items=state.getJSONArray("items");
        for(int i=0;i<items.length();i++){
            JSONObject e=items.getJSONObject(i);
            if(!e.getString("id").equals(id))continue;
            String k=e.getString("type");
            if(op.equals("Forget")){
                items.remove(i);
                JSONArray rows=state.getJSONArray("training");
                for(int j=rows.length()-1;j>=0;j--) if(rows.getJSONObject(j).getString("id").equals(id)) rows.remove(j);
            } else if(k.equals("task"))e.put("done",!e.optBoolean("done"));
            else if(k.equals("habit"))e.put("last",e.optString("last").equals(today())?"":today());
            else if(k.equals("card")){
                int level=op.equals("Again")?0:Math.min(6,e.getInt("level")+1);
                int[] days={0,1,3,7,14,30,60};
                e.put("level",level).put("due",System.currentTimeMillis()+days[level]*86400000L);
            } else throw new IllegalArgumentException("Invalid action.");
            audit(state,op+" "+k);
            return state;
        }
        throw new IllegalArgumentException("Entry no longer exists.");
    }
}
