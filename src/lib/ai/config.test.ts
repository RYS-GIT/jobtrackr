import { describe, expect, it } from "vitest";
import { getAiConfig } from "./config";

describe("getAiConfig", () => {
  it("reads model names and host from env", () => {
    const config = getAiConfig({
      LLM_MODEL: "llama3.2",
      EMBED_MODEL: "nomic-embed-text",
      OLLAMA_HOST: "http://localhost:11434",
    });
    expect(config).toEqual({
      host: "http://localhost:11434",
      llmModel: "llama3.2",
      embedModel: "nomic-embed-text",
    });
  });

  it("defaults the host when OLLAMA_HOST is unset", () => {
    const config = getAiConfig({ LLM_MODEL: "m", EMBED_MODEL: "e" });
    expect(config.host).toBe("http://127.0.0.1:11434");
  });

  it("treats an empty OLLAMA_HOST as unset", () => {
    const config = getAiConfig({ LLM_MODEL: "m", EMBED_MODEL: "e", OLLAMA_HOST: "" });
    expect(config.host).toBe("http://127.0.0.1:11434");
  });

  it.each([undefined, "", "  "])("defaults EMBED_MODEL to nomic-embed-text when it is %j", (value) => {
    expect(getAiConfig({ LLM_MODEL: "m", EMBED_MODEL: value }).embedModel).toBe("nomic-embed-text");
  });

  it("throws when LLM_MODEL is missing", () => {
    expect(() => getAiConfig({ EMBED_MODEL: "e" })).toThrow(/LLM_MODEL/);
  });

  it("rejects an invalid OLLAMA_HOST", () => {
    expect(() => getAiConfig({ LLM_MODEL: "m", EMBED_MODEL: "e", OLLAMA_HOST: "not a url" })).toThrow(
      /OLLAMA_HOST/,
    );
  });
});
