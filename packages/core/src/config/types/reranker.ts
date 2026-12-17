export type RerankerTransformersConfig = {};

export type RerankerCohereConfig = {
  baseURL?: string;
  model?: 'rerank-english-v2.0' | 'rerank-multilingual-v2.0' | string;
};

export type RerankerVoyageAIConfig = {
  baseURL?: string;
  model?: 'rerank-lite-1' | string;
};

export type RerankerJinaAIConfig = {
  model?:
    | 'jina-reranker-v2-base-multilingual'
    | 'jina-reranker-v1-base-en'
    | 'jina-reranker-v1-turbo-en'
    | 'jina-reranker-v1-tiny-en'
    | 'jina-colbert-v1-en'
    | string;
};

export type RerankerNvidiaConfig = {
  baseURL?: string;
  model?: 'nvidia/rerank-qa-mistral-4b' | string;
};

export type RerankerContextualAIConfig = {
  model?:
    | 'ctxl-rerank-v2-instruct-multilingual'
    | 'ctxl-rerank-v2-instruct-multilingual-mini'
    | 'ctxl-rerank-v1-instruct'
    | string;
  instruction?: string;
  topN?: number;
};

export type RerankerOpenAIConfig = {
  baseURL?: string;
  model?: string;
};

export type RerankerTypeSafeAIConfig = {
  baseURL?: string;
  model?: string;
};

export type RerankerConfig =
  | RerankerCohereConfig
  | RerankerContextualAIConfig
  | RerankerJinaAIConfig
  | RerankerNvidiaConfig
  | RerankerOpenAIConfig
  | RerankerTransformersConfig
  | RerankerTypeSafeAIConfig
  | RerankerVoyageAIConfig
  | Record<string, any>
  | undefined;

export type Reranker =
  | 'reranker-cohere'
  | 'reranker-contextualai'
  | 'reranker-jinaai'
  | 'reranker-nvidia'
  | 'reranker-openai'
  | 'reranker-transformers'
  | 'reranker-typesafeai'
  | 'reranker-voyageai'
  | 'none'
  | string;

export type RerankerConfigType<R> = R extends 'reranker-cohere'
  ? RerankerCohereConfig
  : R extends 'reranker-jinaai'
  ? RerankerJinaAIConfig
  : R extends 'reranker-nvidia'
  ? RerankerNvidiaConfig
  : R extends 'reranker-openai'
  ? RerankerOpenAIConfig
  : R extends 'reranker-typesafeai'
  ? RerankerTypeSafeAIConfig
  : R extends 'reranker-contextualai'
  ? RerankerContextualAIConfig
  : R extends 'reranker-transformers'
  ? RerankerTransformersConfig
  : R extends 'reranker-voyageai'
  ? RerankerVoyageAIConfig
  : R extends 'none'
  ? undefined
  : Record<string, any> | undefined;
