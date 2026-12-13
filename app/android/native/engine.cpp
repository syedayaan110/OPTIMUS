#include <jni.h>
#include "llama.h"
#include <string>
#include <vector>
#include <memory>
#include <mutex>
#include <atomic>
#include <algorithm>
#include <chrono>

extern "C" {
    void vosk_set_log_level(int level);
    void *vosk_model_new(const char *);
    void vosk_model_free(void *);
    void *vosk_recognizer_new_grm(void *, float, const char *);
    void vosk_recognizer_set_words(void *, int);
    int vosk_recognizer_accept_waveform_s(void *, const short *, int);
    const char *vosk_recognizer_result(void *);
    void vosk_recognizer_free(void *);
}

namespace {
std::mutex busy;
std::once_flag init;
std::atomic<long long> cancelled{0};
struct Job {
    long long id;
    std::chrono::steady_clock::time_point deadline;
};
bool abortJob(void *data) {
    Job &j=*static_cast<Job*>(data);
    return j.id <= cancelled.load() || std::chrono::steady_clock::now() > j.deadline;
}
std::string text(JNIEnv *env,jbyteArray bytes) {
    std::string ret(env->GetArrayLength(bytes), '\0');
    env->GetByteArrayRegion(bytes, 0, ret.size(), reinterpret_cast<jbyte*>(&ret[0]));
    return ret;
}
jbyteArray bytes(JNIEnv *env,const std::string &value) {
    auto out=env->NewByteArray(value.size());
    if(out) env->SetByteArrayRegion(out,0,value.size(),reinterpret_cast<const jbyte*>(value.data()));
    return out;
}
struct Listener {
    void *model=nullptr, *recognizer=nullptr;
    ~Listener() {
        if(recognizer) vosk_recognizer_free(recognizer);
        if(model) vosk_model_free(model);
    }
};
}
#define ENGINE(x) Java_in_ayaan_optimus_Engine_##x
extern "C" JNIEXPORT void JNICALL ENGINE(cancel)(JNIEnv*,jclass,jlong id) {
    auto past=cancelled.load();
    while(past < id && !cancelled.compare_exchange_weak(past,id)) {}
}
extern "C" JNIEXPORT jbyteArray JNICALL ENGINE(generate)(JNIEnv *env,jclass,jbyteArray path,
        jbyteArray input,jint limit,jlong id,jobject progress) {
    std::lock_guard<std::mutex> guard(busy);
    Job job{id,std::chrono::steady_clock::now()+std::chrono::seconds(210)};
    if(limit<1 || limit>192 || abortJob(&job)) return nullptr;
    try {
        std::call_once(init,[]{
            llama_log_set([](ggml_log_level,const char*,void*){},nullptr);
            llama_backend_init();
        });
        auto mp=llama_model_default_params();
        mp.n_gpu_layers=0;
        mp.use_extra_bufts=false; // Keep quantized CPU weights mapped on memory-limited phones.
        mp.progress_callback=[](float,void* data){return !abortJob(data);};
        mp.progress_callback_user_data=&job;
        std::unique_ptr<llama_model,decltype(&llama_model_free)> model(
            llama_model_load_from_file(text(env,path).c_str(),mp),llama_model_free);
        if(!model || abortJob(&job)) return nullptr;
        auto vocab=llama_model_get_vocab(model.get());
        auto p=text(env,input);
        std::vector<llama_token> tokens(832);
        int n=llama_tokenize(vocab,p.data(),p.size(),tokens.data(),tokens.size(),true,true);
        if(n<1 || n+limit>1024) return nullptr;
        auto cp=llama_context_default_params();
        cp.n_ctx=1024; cp.n_batch=128; cp.n_ubatch=128;
        cp.n_threads=3; cp.n_threads_batch=3;
        cp.abort_callback=abortJob; cp.abort_callback_data=&job;
        std::unique_ptr<llama_context,decltype(&llama_free)> ctx(
            llama_init_from_model(model.get(),cp),llama_free);
        if(!ctx) return nullptr;
        std::unique_ptr<llama_sampler,decltype(&llama_sampler_free)> sampler(
            llama_sampler_chain_init(llama_sampler_chain_default_params()),llama_sampler_free);
        if(!sampler) return nullptr;
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_penalties(llama_vocab_n_tokens(vocab),64,1.12f,0.06f,0.12f));
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_k(20));
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_p(0.8f,1));
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_temp(0.7f));
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_dist(2026));
        std::unique_ptr<llama_batch_ext,decltype(&llama_batch_ext_free)> batch(
            llama_batch_ext_init(ctx.get()),llama_batch_ext_free);
        if(!batch || !sampler) return nullptr;
        int pos=0;
        auto decode=[&](const llama_token *data,int count){
            llama_batch_ext_clear(batch.get());
            for(int i=0;i<count;++i) {
                int idx=llama_batch_ext_add_token(batch.get(),0,data[i]);
                llama_pos at=pos++;
                llama_batch_ext_set_pos(batch.get(),idx,&at);
            }
            llama_batch_ext_set_output_logits(batch.get(),count-1,true);
            return !abortJob(&job) && llama_process(ctx.get(),LLAMA_PROCESS_TYPE_DECODE,batch.get())==0;
        };
        for(int i=0;i<n;i+=128) if(!decode(tokens.data()+i,std::min(128,n-i))) return nullptr;
        jmethodID emit=progress ? env->GetMethodID(env->GetObjectClass(progress),"update","([B)V") : nullptr;
        std::string reply;
        std::vector<llama_token> generated;
        for(int i=0;i<limit && !abortJob(&job);++i) {
            auto token=llama_sampler_sample(sampler.get(),ctx.get(),-1);
            if(llama_vocab_is_eog(vocab,token)) break;
            generated.push_back(token);
            // Abort a repeated sequence instead of streaming the same phrase indefinitely.
            for(int length=3;length<=18 && 4*length<=(int)generated.size();length++){
                auto end=generated.end();
                if(std::equal(end-4*length,end-length,end-3*length))
                    return bytes(env,"Repetition detected. Try a shorter question or a different language.");
            }
            char buf[1024];
            int len=llama_token_to_piece(vocab,token,buf,sizeof(buf),0,false);
            if(len<0) return nullptr;
            reply.append(buf,len);
            if(emit && i%5==0) {
                auto arr=bytes(env,reply);
                env->CallVoidMethod(progress,emit,arr);
                env->DeleteLocalRef(arr);
                if(env->ExceptionCheck()) return nullptr;
            }
            if(i+1<limit && !decode(&token,1)) return nullptr;
        }
        if((int)generated.size()==limit) reply+="\n\n[Reply limit reached]";
        return abortJob(&job)?nullptr:bytes(env,reply);
    } catch(...) { return nullptr; }
}

extern "C" JNIEXPORT jlong JNICALL ENGINE(openEar)(JNIEnv *env,jclass,jbyteArray path) {
    try {
        vosk_set_log_level(-1);
        std::unique_ptr<Listener> ear(new Listener());
        ear->model=vosk_model_new(text(env,path).c_str());
        if(!ear->model) return 0;
        ear->recognizer=vosk_recognizer_new_grm(ear->model,16000,R"(["hey optimus","stop listening","[unk]"])");
        if(ear->recognizer) vosk_recognizer_set_words(ear->recognizer,1);
        return ear->recognizer?reinterpret_cast<jlong>(ear.release()):0;
    }catch(...) {return 0;}
}
extern "C" JNIEXPORT jstring JNICALL ENGINE(hear)(JNIEnv *env,jclass,jlong handle,jshortArray samples,jint n) {
    if(!handle || n<=0 || n>env->GetArrayLength(samples)) return nullptr;
    auto ear=reinterpret_cast<Listener*>(handle);
    auto data=env->GetShortArrayElements(samples,nullptr);
    if(!data) return nullptr;
    int status=vosk_recognizer_accept_waveform_s(ear->recognizer,data,n);
    env->ReleaseShortArrayElements(samples,data,JNI_ABORT);
    return status==1?env->NewStringUTF(vosk_recognizer_result(ear->recognizer)):nullptr;
}
extern "C" JNIEXPORT void JNICALL ENGINE(closeEar)(JNIEnv*,jclass,jlong ear) {
    delete reinterpret_cast<Listener*>(ear);
}
