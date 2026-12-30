import { providers } from "../public/providers.js";

const text = (maxLength) => ({ type: "string", minLength: 1, maxLength });
const object = (properties, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const messages = {
  type: "array",
  minItems: 1,
  maxItems: 12,
  items: object({
    role: { type: "string", enum: ["user", "assistant"] },
    content: text(12000),
  }),
};
const mode = {
  type: "string",
  enum: ["direct", "reason", "review", "document", "research", "plan"],
  default: "direct",
};
const model = { type: "string" };
const provider = { type: "string", enum: Object.keys(providers) };
const image = {
  question: text(500),
  jpeg: {
    ...text(1800000),
    contentEncoding: "base64",
    contentMediaType: "image/jpeg",
  },
};
const json = (schema) => ({ "application/json": { schema } });
const responses = {
  200: { description: "Success", content: json({ type: "object" }) },
  default: {
    description: "Request or upstream error",
    content: json(object({ error: { type: "string" } })),
  },
};
function post(summary, schema, personal = false, parameters = []) {
  return {
    summary,
    parameters,
    ...(personal ? { security: [{ personalKey: [] }] } : {}),
    requestBody: { required: true, content: json(schema) },
    responses,
  };
}
const header = (name, required = false) => ({
  in: "header",
  name,
  required,
  schema: { type: "string" },
});
export const contract = {
  openapi: "3.1.0",
  info: { title: "OPTIMUS web API", version: "1.0.0" },
  components: {
    securitySchemes: { personalKey: { type: "http", scheme: "bearer" } },
  },
  paths: {
    "/api/v1/shared": {
      get: {
        summary: "Read shared availability and configuration version",
        responses,
      },
      post: post(
        "Same-origin shared inference. Use the current configuration version. Chat limit is 18,000 characters.",
        {
          oneOf: [
            object({ kind: { const: "chat" }, messages, mode }, [
              "kind",
              "messages",
            ]),
            object({ kind: { const: "vision" }, ...image }),
          ],
        },
        false,
        [header("X-Optimus-Shared", true), header("X-Optimus-Consent")],
      ),
    },
    "/api/v1/chat": {
      post: post(
        "Personal inference with up to 40,000 total characters",
        object(
          { messages, mode, provider, model, adaptive: { type: "boolean" } },
          ["messages"],
        ),
        true,
      ),
    },
    "/api/v1/vision": {
      post: post(
        "Analyze a user-selected JPEG",
        object({
          ...image,
          provider: {
            type: "string",
            enum: Object.keys(providers).filter((k) => k !== "custom"),
          },
          model,
        }),
        true,
      ),
    },
    "/api/v1/research": {
      post: post(
        "Research a public topic with at most one optional search key",
        object({ question: { ...text(500), minLength: 2 } }),
        false,
        [header("X-Search-Key"), header("X-Tavily-Key")],
      ),
    },
  },
};
export default function handler(req, res) {
  res.setHeader("Cache-Control", "public, max-age=300");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Use GET." });
  }
  return res.status(200).json(contract);
}
