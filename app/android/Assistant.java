package in.ayaan.optimus;

import java.util.*;
import java.io.*;
import java.net.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.regex.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Read-only conversational layer. The classifier cannot create a new step. */
final class Assistant {
    static final String[] labels={"other","time","agenda","task","draft","research","weather"};
    static final int WIDTH=32768;
    private final byte[] weights;
    private String lastQuery="";
    private static final Pattern WORDS=Pattern.compile("[\\p{L}\\p{M}\\p{N}]+");
    Assistant(InputStream source) throws IOException {
        byte[] bytes=read(source,350000);
        String text=new String(bytes,UTF_8);
        weights=Base64.getDecoder().decode(text.substring(text.indexOf('"')+1,text.lastIndexOf('"')));
        if(weights.length!=(WIDTH+1)*labels.length) throw new IOException("Invalid classifier");
    }
    String classify(String question){
        Set<Integer> keys=new HashSet<>();
        Matcher match=WORDS.matcher(Notebook.normalize(question));
        while(match.find()){
            String token=match.group(),word="^"+token+"$";
            keys.add(("="+token).hashCode()&(WIDTH-1));
            for(int i=0;i+2<word.length();i++)keys.add(word.substring(i,i+3).hashCode()&(WIDTH-1));
        }
        double best=Double.NEGATIVE_INFINITY;
        String result="other";
        for(int i=0;i<labels.length;i++){
            int base=i*(WIDTH+1),sum=0;
            for(int f:keys)sum+=weights[base+f];
            double score=sum/Math.sqrt(Math.max(1,keys.size()))+weights[base+WIDTH];
            if(score>best){best=score;result=labels[i];}
        }
        return result;
    }
    static String fold(String x){
        return x.replace("aa","a").replace("ee","i").replace("oo","u").replace("ph","f")
            .replace("kh","k").replace("gh","g").replace("w","v").replace("z","j").replace("ck","k");
    }
    static Set<String> terms(String text){
        Set<String> set=new HashSet<>();
        for(String w:Notebook.words(text))if(w.length()>1&&!w.matches("what|my|the|for|is|do|you|about|have|tell|me|are|and|from|show|did|say|remember|please|hai|ka|ki|mera|meri|kya|when|where|your|find"))set.add(fold(w));
        return set;
    }
    static String recall(JSONObject db,String query)throws Exception{
        Set<String> q=terms(query);
        if(q.isEmpty())return "";
        List<JSONObject> results=new ArrayList<>();
        Map<JSONObject,Integer> score=new HashMap<>();
        JSONArray a=db.getJSONArray("items");
        for(int i=0;i<a.length();i++){
            JSONObject e=a.getJSONObject(i);
            Set<String> match=terms(e.getString("text"));
            match.retainAll(q);
            if(match.isEmpty())continue;
            results.add(e);score.put(e,match.size());
        }
        Collections.sort(results,(a1,b)->score.get(b)-score.get(a1));
        StringBuilder out=new StringBuilder();
        for(JSONObject e:results.subList(0,Math.min(4,results.size())))
            out.append(Notebook.day(e.getLong("at"))+" · "+e.getString("type")+" · "+Notebook.line(e)+"\n");
        return out.toString().trim();
    }
    static void check(String q){
        Notebook.require(q.length()>0 && q.length()<=500,"Enter a question of 1–500 characters.");
        Notebook.require(!Notebook.sensitive.matcher(Notebook.normalize(q)).find()&&!q.matches("(?s).*\\b[0-9]{4,8}\\b.*\\b(code|login)\\b.*"),
            "Keep passwords, tokens and codes out of questions.");
    }
    String answer(JSONObject db,String question,boolean deep)throws Exception{
        String q=Notebook.normalize(question).replaceAll("[?!.؟]+$","");
        check(question);
        if(q.matches("more|tell me more|aur batao|مزید")&&!lastQuery.isEmpty())q=lastQuery;
        else lastQuery=q;
        String route=classify(q);
        if(q.matches("hello|hi|hey|hello optimus|hi optimus|hey optimus|how are you|salaam|salam|namaste|السلام علیکم"))
            return "Hi. I can plan your day, check spending or look through your notes. What should we start with?";
        if(q.matches("thanks|thank you|shukriya|شکریہ"))return "Any time.";
        if(q.matches(".*(prepare my week|plan my week|weekly plan|this week).*"))return Notebook.summary(db,"week");
        if(q.matches(".*(spend|budget|spent|kharch|خرچ).*"))return Notebook.summary(db,"budget");
        if(q.matches(".*(pending tasks|my tasks|mere kaam|kaam dikhao|کام دکھاؤ|to-do list).*"))
            return Notebook.summary(db,"tasks");
        if(q.matches(".*(morning brief|brief me|plan my day|my day|what should i do|what.s next).*") || q.equals("brief")){
            String report=Notebook.summary(db,"brief");
            if(deep)report+="\n\nNext steps\n"+Notebook.summary(db,"tasks")+"\n\nStudy review\n"+Notebook.summary(db,"review");
            return report;
        }
        if(q.matches("what time is it|time|date|today.s date|abhi kitne baje hain|وقت|samay|waqt kya hai"))
            return time();
        String hits=recall(db,q);
        if(!hits.isEmpty())return "From your notebook\n"+hits+"\n\nThese are saved entries. Check the dates before relying on them.";
        if(route.equals("time"))return "Your local clock in India · "+time();
        if(route.equals("agenda"))return "Your saved task list\n"+Notebook.summary(db,"tasks")+"\nNo external calendar is connected.";
        if(route.equals("task"))return "That sounds like a task. In Today, enter task followed by the action and review it. I haven’t saved anything.";
        if(route.equals("draft"))return "You can save an unsent draft from Today. Start it with draft followed by your message.";
        if(route.equals("weather"))return "I don’t have a live weather feed. Check a current local forecast.";
        return "I couldn’t substantiate that from your notebook. Use Research for public sources or connect a private AI server.";
    }
    private static String time(){return ZonedDateTime.now(ZoneId.of("Asia/Kolkata")).format(DateTimeFormatter.ofPattern("EEE, d MMM yyyy · h:mm a 'IST'",Locale.ENGLISH));}
    static byte[] read(InputStream stream,int limit)throws IOException{
        try(InputStream in=stream;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))!=-1){
                if(out.size()+n>limit)throw new IOException("Response too large");
                out.write(buf,0,n);
            }
            return out.toByteArray();
        }
    }
    static JSONObject request(String address,String query,String token)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)new URL(address).openConnection();
        try{
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent","OptimusNotebook/0.3 (https://github.com/syedayaan110/OPTIMUS)");
            c.setRequestProperty("Accept","application/json");
            c.setConnectTimeout(8000);c.setReadTimeout(query==null?12000:90000);
            if(query!=null){
                c.setDoOutput(true);c.setRequestMethod("POST");
                c.setRequestProperty("Content-Type","application/json");
                if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);
                try(OutputStream out=c.getOutputStream()){out.write(query.getBytes(UTF_8));}
            }
            if(c.getResponseCode()!=200)throw new IOException("Source unavailable.");
            return new JSONObject(new String(read(c.getInputStream(),1048576),UTF_8));
        }finally{c.disconnect();}
    }
    static String server(String host,String token,String query,boolean deep,boolean research)throws Exception{
        check(query);
        Notebook.require(host.matches("https://[A-Za-z0-9.-]+(:[0-9]{1,5})?") && token.matches("[A-Za-z0-9_-]{32,128}")&&!token.startsWith("sk-"),"Use your own HTTPS gateway and its access code.");
        String body=new JSONObject().put("question",query).put("deep",deep).put("research",research).toString();
        String answer=request(host+"/ask",body,token).getString("answer");
        return "Server reply\n"+answer;
    }
    static String wiki(JSONObject json,int max)throws Exception{
        JSONArray pages=json.getJSONObject("query").getJSONArray("pages");
        StringBuilder out=new StringBuilder();
        for(int i=0;i<Math.min(max,pages.length());i++){
            JSONObject p=pages.getJSONObject(i);
            String excerpt=p.optString("extract","").trim();
            if(excerpt.isEmpty())continue;
            out.append(p.getString("title")+"\n"+excerpt.substring(0,Math.min(500,excerpt.length()))+
                "\nhttps://en.wikipedia.org/?curid="+p.getLong("pageid")+"\n\n");
        }
        return out.toString();
    }
    static String papers(JSONObject json)throws Exception{
        JSONArray items=json.getJSONObject("message").getJSONArray("items");
        StringBuilder out=new StringBuilder();
        for(int i=0;i<Math.min(items.length(),3);i++){
            JSONObject item=items.getJSONObject(i);
            String doi=item.optString("DOI","");
            if(!doi.matches("10\\.[0-9]{4,9}/[A-Za-z0-9._;()/:+-]+")||item.optJSONArray("title")==null)continue;
            out.append(item.getJSONArray("title").optString(0,"Paper")+"\nhttps://doi.org/"+doi+"\n\n");
        }
        return out.toString();
    }
    static String research(String query,boolean deep)throws Exception{
        check(query);
        String q=URLEncoder.encode(query,"UTF-8").replace("+","%20");
        String intro="",works="";
        try{
            intro=wiki(request("https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&generator=search&gsrsearch="+q+"&gsrlimit=3&prop=extracts%7Cinfo&exintro=1&explaintext=1&exchars=600&inprop=url&origin=*",null,null),deep?3:1);
        }catch(Exception ignored){}
        if(deep&&!Thread.currentThread().isInterrupted())try{
            works=papers(request("https://api.crossref.org/works?query.bibliographic="+q+"&rows=3&select=title,DOI,published",null,null));
        }catch(Exception ignored){}
        if(intro.isEmpty()&&works.isEmpty())return "No sources returned. Check the connection or try a narrower topic.";
        return (intro.isEmpty()?"No encyclopedia results.\n":"Wikipedia contributors · excerpts (CC BY-SA)\n"+intro)+
            (!deep?"":works.isEmpty()?"No Crossref results.":"Crossref · publication leads, full papers unread\n"+works)+
            "\nCheck the original sources. Search results may concern different topics.";
    }
}
