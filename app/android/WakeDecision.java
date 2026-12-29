package in.ayaan.optimus;

import org.json.JSONArray;
import org.json.JSONObject;

/** A stop may be permissive. Opening the microphone for dictation needs two confident words. */
final class WakeDecision {
    static String from(JSONObject result) {
        String text=result.optString("text","");
        if("stop listening".equals(text))return "stop";
        boolean stop=text.endsWith(" stop listening");
        if(!stop&&!"hey optimus".equals(text))return "";
        JSONArray words=result.optJSONArray("result");
        if(words==null||words.length()<2||(!stop&&words.length()!=2))return "";
        String[] expected=stop?new String[]{"stop","listening"}:new String[]{"hey","optimus"};
        double previousEnd=0;
        for(int i=0;i<2;i++){
            JSONObject word=words.optJSONObject(words.length()-2+i);
            if(word==null||!word.optString("word").equals(expected[i]))return "";
            double confidence=word.optDouble("conf",0);
            if(!(confidence>=0.90&&confidence<=1.0))return "";
            if(i==1&&word.optDouble("start",Double.MAX_VALUE)-previousEnd>0.30)return "";
            previousEnd=word.optDouble("end",-1);
        }
        return stop?"stop":"wake";
    }
}
