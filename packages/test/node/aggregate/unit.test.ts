import type Connection from '@weaviate/core/connection';
import Aggregator from '@weaviate/core/v2/graphql/aggregator';
import { describe, expect, it, vi } from 'vitest';

describe('GraphQL aggregation', () => {
  const setup = () => {
    const query: Connection['query'] = vi.fn().mockResolvedValue({ data: {} });
    const builder = new Aggregator({ query } as Connection)
      .withClassName('Photos')
      .withFields('meta { count }');
    return { builder, query };
  };

  it('includes nearImage and objectLimit without other filters', async () => {
    const { builder, query } = setup();
    await builder.withNearImage({ image: 'YWJj' }).withObjectLimit(2).do();

    expect(query).toHaveBeenCalledWith(
      '{Aggregate{Photos(nearImage:{image:"YWJj"},objectLimit:2){meta { count }}}}'
    );
  });

  it('preserves objectLimit: 0 with nearImage', async () => {
    const { builder, query } = setup();
    await builder.withNearImage({ image: 'YWJj' }).withObjectLimit(0).do();

    expect(query).toHaveBeenCalledWith(
      '{Aggregate{Photos(nearImage:{image:"YWJj"},objectLimit:0){meta { count }}}}'
    );
  });

  it('uses the nearImage argument in grouped queries', async () => {
    const { builder, query } = setup();
    await builder.withNearImage({ image: 'YWJj' }).withGroupBy(['category']).do();

    expect(query).toHaveBeenCalledWith(expect.stringContaining('nearImage:{image:"YWJj"}'));
  });
});
