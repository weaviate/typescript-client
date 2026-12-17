import {
  ModuleConfig,
  RerankerCohereConfig,
  RerankerContextualAIConfig,
  RerankerJinaAIConfig,
  RerankerNvidiaConfig,
  RerankerOpenAIConfig,
  RerankerTypeSafeAIConfig,
  RerankerVoyageAIConfig,
} from '../config/types/index.js';

export default {
  /**
   * Create a `ModuleConfig<'reranker-cohere', RerankerCohereConfig>` object for use when reranking using the `reranker-cohere` module.
   *
   * See the [documentation](https://weaviate.io/developers/weaviate/model-providers/cohere/reranker) for detailed usage.
   *
   * @param {RerankerCohereConfig} [config] The configuration for the `reranker-cohere` module.
   * @returns {ModuleConfig<'reranker-cohere', RerankerCohereConfig>} The configuration object.
   */
  cohere: (
    config?: RerankerCohereConfig
  ): ModuleConfig<'reranker-cohere', RerankerCohereConfig | undefined> => {
    return {
      name: 'reranker-cohere',
      config: config,
    };
  },
  /**
   * Create a `ModuleConfig<'reranker-contextualai', RerankerContextualAIConfig>` object for use when reranking using the `reranker-contextualai` module.
   *
   * See the [documentation](https://weaviate.io/developers/weaviate/model-providers/contextualai/reranker) for detailed usage.
   *
   * @param {RerankerContextualAIConfig} [config] The configuration for the `reranker-contextualai` module.
   * @returns {ModuleConfig<'reranker-contextualai', RerankerContextualAIConfig | undefined>} The configuration object.
   */
  contextualai: (
    config?: RerankerContextualAIConfig
  ): ModuleConfig<'reranker-contextualai', RerankerContextualAIConfig | undefined> => {
    return {
      name: 'reranker-contextualai',
      config: config,
    };
  },
  /**
   * Create a `ModuleConfig<'reranker-jinaai', RerankerJinaAIConfig>` object for use when reranking using the `reranker-jinaai` module.
   *
   * See the [documentation](https://weaviate.io/developers/weaviate/model-providers/jinaai/reranker) for detailed usage.
   *
   * @param {RerankerJinaAIConfig} [config] The configuration for the `reranker-jinaai` module.
   * @returns {ModuleConfig<'reranker-jinaai', RerankerJinaAIConfig | undefined>} The configuration object.
   */
  jinaai: (
    config?: RerankerJinaAIConfig
  ): ModuleConfig<'reranker-jinaai', RerankerJinaAIConfig | undefined> => {
    return {
      name: 'reranker-jinaai',
      config: config,
    };
  },
  /**
   * Create a `ModuleConfig<'reranker-nvidia', RerankerNvidiaConfig>` object for use when reranking using the `reranker-nvidia` module.
   *
   * See the [documentation](https://weaviate.io/developers/weaviate/model-providers/nvidia/reranker) for detailed usage.
   *
   * @param {RerankerNvidiaConfig} [config] The configuration for the `reranker-nvidia` module.
   * @returns {ModuleConfig<'reranker-nvidia', RerankerNvidiaConfig | undefined>} The configuration object.
   */
  nvidia: (
    config?: RerankerNvidiaConfig
  ): ModuleConfig<'reranker-nvidia', RerankerNvidiaConfig | undefined> => {
    return {
      name: 'reranker-nvidia',
      config: config,
    };
  },
  /**
   * Create a `ModuleConfig<'reranker-openai', RerankerOpenAIConfig>` object for use when reranking using the `reranker-openai` module.
   *
   * See the [documentation](https://weaviate.io/developers/weaviate/model-providers) for detailed usage.
   *
   * @param {RerankerOpenAIConfig} [config] The configuration for the `reranker-openai` module.
   * @returns {ModuleConfig<'reranker-openai', RerankerOpenAIConfig | undefined>} The configuration object.
   */
  openai: (
    config?: RerankerOpenAIConfig
  ): ModuleConfig<'reranker-openai', RerankerOpenAIConfig | undefined> => {
    return {
      name: 'reranker-openai',
      config: config,
    };
  },
  /**
   * Create a `ModuleConfig<'reranker-transformers', Record<string, never>>` object for use when reranking using the `reranker-transformers` module.
   *
   * See the [documentation](https://weaviate.io/developers/weaviate/model-providers/transformers/reranker) for detailed usage.
   *
   * @returns {ModuleConfig<'reranker-transformers', Record<string, never>>} The configuration object.
   */
  transformers: (): ModuleConfig<'reranker-transformers', Record<string, never>> => {
    return {
      name: 'reranker-transformers',
      config: {},
    };
  },
  /**
   * Create a `ModuleConfig<'reranker-typesafeai', RerankerTypeSafeAIConfig>` object for use when reranking using the `reranker-typesafeai` module.
   *
   * See the [documentation](https://weaviate.io/developers/weaviate/model-providers) for detailed usage.
   *
   * @param {RerankerTypeSafeAIConfig} [config] The configuration for the `reranker-typesafeai` module.
   * @returns {ModuleConfig<'reranker-typesafeai', RerankerTypeSafeAIConfig | undefined>} The configuration object.
   */
  typesafeai: (
    config?: RerankerTypeSafeAIConfig
  ): ModuleConfig<'reranker-typesafeai', RerankerTypeSafeAIConfig | undefined> => {
    return {
      name: 'reranker-typesafeai',
      config: config,
    };
  },
  /**
   * Create a `ModuleConfig<'reranker-voyageai', RerankerVoyageAIConfig>` object for use when reranking using the `reranker-voyageai` module.
   *
   * See the [documentation](https://weaviate.io/developers/weaviate/model-providers/voyageai/reranker) for detailed usage.
   *
   * @param {RerankerVoyageAIConfig} [config] The configuration for the `reranker-voyage-ai` module.
   * @returns {ModuleConfig<'reranker-voyage-ai', RerankerVoyageAIConfig | undefined>} The configuration object.
   */
  voyageAI: (
    config?: RerankerVoyageAIConfig
  ): ModuleConfig<'reranker-voyageai', RerankerVoyageAIConfig | undefined> => {
    return {
      name: 'reranker-voyageai',
      config: config,
    };
  },
};
