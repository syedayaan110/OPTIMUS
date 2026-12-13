# Optional single-user AI gateway

The notebook and the full Windows offline chat work without this service. Use it only when a phone or desktop should send an explicitly reviewed question to a private machine. The credential given to a client is a gateway token. Never give the client a provider key.

## Private deployment

1. On a computer you control, use Python 3.11+ and an installed Ollama server with a local model. The default identifier is `qwen2.5:1.5b`. Install that model separately through Ollama if you want to use this backend. Its terms are separate from the bundled Windows model.
2. Generate a random token in a trusted secret manager, 32–128 URL-safe characters. Inject it as `OPTIMUS_GATEWAY_TOKEN` using the operating environment. Do not commit secrets or put them in arguments. The default `OPTIMUS_DAILY_LIMIT` is five authorised provider attempts per IST day. Failed provider requests count toward the limit.
3. Run `python service.py` from this directory. It listens on loopback port 8787. Use an authenticated private network and a trusted HTTPS reverse proxy to expose only POST /ask to your devices. Limit body size, set request timeouts, avoid body or header logging and restrict clients at the proxy. The app will reject an HTTP address. No server or domain is supplied with the build.
4. In **Ask → AI server**, verify the server address and question before sending. Type only your server’s base HTTPS origin and client token. Cancel if the address is unfamiliar. An Ollama response is labelled local and has no live web results.

## Optional OpenAI route

The operator can choose `OPTIMUS_PROVIDER=openai`, inject a project-scoped `OPENAI_API_KEY` through a secret manager and set `OPTIMUS_ALLOW_PAID=yes`. The default model is `gpt-5-mini`. Set `OPTIMUS_MODEL` to a compatible model identifier available to that project if needed. Check current [API pricing](https://developers.openai.com/api/docs/pricing) and [web search support](https://developers.openai.com/api/docs/guides/tools-web-search). Set a provider budget and monitor usage. The local request limit alone cannot guarantee a spending ceiling. API billing is separate from ChatGPT subscriptions.

The Responses API request disables stored responses. The prompt and any search queries still leave the device. Deep review requests high reasoning effort. Web mode requires a completed search call and citation annotations. Without both, the gateway withholds the generated research answer. URLs are shown as text. A URL does not prove a claim. No model output is executed.

## Operating limits

One client token, one operator, one quota and a sequential HTTP worker. This is a private pilot service. Do not expose it to public traffic or use it as a multi-tenant service. Review retention, incident response, tenant separation, authentication, model terms and key rotation before commercial use. Mocked provider tests cannot establish account entitlement or real billing. The public source collection in the apps works independently of this gateway.

The sensitive-text checks derive from the supplied Phase 1 project, also present in v0.2. Its [MIT notice](UPSTREAM-LICENSE) is preserved for that code.
