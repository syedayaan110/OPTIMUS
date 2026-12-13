package in.ayaan.optimus;

import java.net.*;
import org.json.*;

public class PeerTest {
    static void check(boolean v) {if(!v)throw new AssertionError();}
    public static void main(String[] args)throws Exception{
        for(String host:new String[]{"example.com","8.8.8.8","127.0.0.1","0.0.0.0"}){
            try{new Peer(host,"33333333333333333333333333333333");throw new AssertionError();}
            catch(IllegalArgumentException ok){}
        }
        JSONObject blank=new JSONObject("{version:1,items:[],training:[],audit:[]}");
        JSONObject phone=new JSONObject(blank.toString());
        String id="222222222222222222222222";
        JSONObject note=new JSONObject().put("id",id).put("type","memory").put("at",2).put("text","چائے");
        phone.getJSONArray("items").put(note);
        Peer.stamp(blank,phone);
        JSONObject stale=new JSONObject(phone.toString());
        InetAddress local=InetAddress.getByName("127.0.0.1");
        try(Peer wrong=new Peer(local,"44444444444444444444444444444444")){
            try{wrong.exchange(phone);throw new AssertionError();}catch(java.io.IOException ok){}
        }
        Peer peer=new Peer(local,"33333333333333333333333333333333");
        JSONObject both=Peer.merge(phone,peer.exchange(phone));
        check(both.getJSONArray("items").length()==2);
        check(both.getJSONArray("items").getJSONObject(0).getString("text").equals("چائے"));
        JSONObject updated=Peer.merge(both,peer.exchange(both));
        check(updated.getJSONArray("items").getJSONObject(1).getBoolean("done"));
        check(Peer.merge(updated,peer.exchange(updated))==updated);
        JSONObject removed=new JSONObject(updated.toString());
        removed.getJSONArray("items").remove(0);
        Peer.stamp(updated,removed);
        check(Peer.merge(removed,peer.exchange(removed))==removed);
        try{peer.exchange(removed);throw new AssertionError();}catch(javax.crypto.BadPaddingException ok){}
        JSONObject caughtUp=Peer.merge(stale,peer.exchange(stale));
        check(caughtUp.getJSONArray("items").length()==1 && caughtUp.getJSONArray("removed").getString(0).equals(id));
        peer.close();
        try{peer.exchange(phone);throw new AssertionError();}catch(java.io.IOException ok){}
        System.out.println("Loopback sync passed. Wrong keys, tamper, replay, ties, edits, duplicates, stale saves, deletion and stop.");
    }
}
