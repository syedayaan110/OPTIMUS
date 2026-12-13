package in.ayaan.optimus;

final class Engine {
    static {System.loadLibrary("optimus");}
    interface Progress {void update(byte[] partial);}
    static native byte[] generate(byte[] path,byte[] prompt,int limit,long id,Progress progress);
    static native void cancel(long id);
    static native long openEar(byte[] directory);
    static native String hear(long handle,short[] samples,int count);
    static native void closeEar(long handle);
}
