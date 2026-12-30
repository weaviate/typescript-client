import Ask from '@weaviate/core/v2/graphql/ask';
import Hybrid from '@weaviate/core/v2/graphql/hybrid';
import NearImage from '@weaviate/core/v2/graphql/nearImage';
import NearMedia, { NearMediaType } from '@weaviate/core/v2/graphql/nearMedia';
import NearObject from '@weaviate/core/v2/graphql/nearObject';
import NearText from '@weaviate/core/v2/graphql/nearText';
import NearVector from '@weaviate/core/v2/graphql/nearVector';
import { describe, expect, it } from 'vitest';

describe('GraphQL distance and certainty thresholds', () => {
  it.each([
    ['nearVector', new NearVector({ vector: [1, 0], distance: 0 })],
    ['nearObject', new NearObject({ id: '00000000-0000-4000-8000-000000000001', distance: 0 })],
    ['nearText', new NearText({ concepts: ['cat'], distance: 0 })],
    ['nearImage', new NearImage({ image: 'YWJj', distance: 0 })],
    ['nearMedia', new NearMedia({ media: 'YWJj', type: NearMediaType.Audio, distance: 0 })],
    ['ask', new Ask({ question: 'Who?', distance: 0 })],
    [
      'hybrid nearVector',
      new Hybrid({ query: 'cat', searches: [{ nearVector: { vector: [1, 0], distance: 0 } }] }),
    ],
    [
      'hybrid nearText',
      new Hybrid({ query: 'cat', searches: [{ nearText: { concepts: ['cat'], distance: 0 } }] }),
    ],
  ])('preserves zero distance in %s', (_, filter) => {
    expect(filter.toString()).toContain('distance:0');
  });

  it.each([
    ['nearVector', new NearVector({ vector: [1, 0], certainty: 0 })],
    ['nearObject', new NearObject({ id: '00000000-0000-4000-8000-000000000001', certainty: 0 })],
    ['nearText', new NearText({ concepts: ['cat'], certainty: 0 })],
    ['nearImage', new NearImage({ image: 'YWJj', certainty: 0 })],
    ['nearMedia', new NearMedia({ media: 'YWJj', type: NearMediaType.Audio, certainty: 0 })],
    ['ask', new Ask({ question: 'Who?', certainty: 0 })],
    [
      'hybrid nearVector',
      new Hybrid({ query: 'cat', searches: [{ nearVector: { vector: [1, 0], certainty: 0 } }] }),
    ],
    [
      'hybrid nearText',
      new Hybrid({ query: 'cat', searches: [{ nearText: { concepts: ['cat'], certainty: 0 } }] }),
    ],
  ])('preserves zero certainty in %s', (_, filter) => {
    expect(filter.toString()).toContain('certainty:0');
  });

  it('omits distance and certainty when unset', () => {
    expect(new NearVector({ vector: [1, 0] }).toString()).toBe('{vector:[1,0]}');
  });
});
