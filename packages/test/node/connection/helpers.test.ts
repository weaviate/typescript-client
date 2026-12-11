import weaviate from '@weaviate/node';
import { describe, expect, it } from 'vitest';

const WCD_URL = 'https://piblpmmdsiknacjnm1ltla.c1.europe-west3.gcp.weaviate.cloud';
const WCD_KEY = process.env.WCS_JOURNEY_KEY;

(WCD_KEY ? describe : describe.skip)('Testing of the connection helper methods', () => {
  it('should connect to a WCS cluster', () => {
    return weaviate
      .connectToWeaviateCloud(WCD_URL, {
        authCredentials: new weaviate.ApiKey(WCD_KEY as string),
      })
      .then((client) => client.getMeta())
      .then((res: any) => {
        expect(res.version).toBeDefined();
      })
      .catch((e: any) => {
        throw new Error('it should not have errord: ' + e);
      });
  });

  it('should connect to a local cluster', () => {
    return weaviate
      .connectToLocal()
      .then((client) => client.getMeta())
      .then((res: any) => {
        expect(res.version).toBeDefined();
      })
      .catch((e: any) => {
        throw new Error('it should not have errord: ' + e);
      });
  });
});
