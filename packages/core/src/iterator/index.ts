import { WeaviateDeserializationError } from '../errors.js';
import { WeaviateObject } from '../types/index.js';

const ITERATOR_CACHE_SIZE = 100;

export class Iterator<T, V> {
  private cache: WeaviateObject<T, V>[] = [];
  private last: string | undefined = undefined;
  private ready = Promise.resolve();
  constructor(private query: (limit: number, after?: string) => Promise<WeaviateObject<T, V>[]>) {
    this.query = query;
  }

  [Symbol.asyncIterator]() {
    return {
      next: () => {
        const result = this.ready.then(() => this.readNext());
        // Queue reads behind the current one, even if its caller receives an error.
        this.ready = result.then(
          () => undefined,
          () => undefined
        );
        return result;
      },
    };
  }

  private async readNext(): Promise<IteratorResult<WeaviateObject<T, V>>> {
    if (this.cache.length == 0) {
      this.cache = await this.query(ITERATOR_CACHE_SIZE, this.last);
    }
    if (this.cache.length == 0) {
      return {
        done: true,
        value: undefined,
      };
    }
    const obj = this.cache.shift();
    if (obj === undefined) {
      throw new WeaviateDeserializationError('Object iterator returned an object that is undefined');
    }
    this.last = obj.uuid;
    if (this.last === undefined) {
      throw new WeaviateDeserializationError('Object iterator returned an object without a UUID');
    }
    return {
      done: false,
      value: obj,
    };
  }
}
