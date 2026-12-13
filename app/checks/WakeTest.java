package in.ayaan.optimus;
import java.util.*;
import java.nio.file.*;
import org.json.*;
class WakeTest {
    public static void main(String[] args)throws Exception{
        Set<String> wakes=new HashSet<>(),stops=new HashSet<>(),bad=new HashSet<>();
        for(String line:Files.readAllLines(Paths.get(args[0]))){
            JSONObject row=new JSONObject(line);
            String decision=WakeDecision.from(row.getJSONObject("result"));
            int kind=row.getInt("case");
            if(kind==0&&decision.equals("wake"))wakes.add(row.getString("trial"));
            else if(kind==1&&decision.equals("stop"))stops.add(row.getString("trial"));
            else if(!decision.isEmpty())bad.add(row.getString("trial"));
        }
        System.out.println("Accepted wake: "+wakes.size()+"/5. Stop: "+stops.size()+"/5. Wrong activations: "+bad);
        if(!bad.isEmpty()||wakes.size()<3||stops.size()<3)throw new AssertionError();
        if(!WakeDecision.from(new JSONObject().put("text","hey optimus")).isEmpty())throw new AssertionError();
    }
}
