import { fakeStorage } from '../testing/fake-storage';
import { readStored, writeStored } from './stored-value';

const blockedStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('stored value', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads a saved value and writes a new one', () => {
    vi.stubGlobal('localStorage', fakeStorage({ a: '1' }));
    expect(readStored('a')).toBe('1');
    writeStored('b', '2');
    expect(readStored('b')).toBe('2');
  });

  it('reads null when nothing is saved', () => {
    vi.stubGlobal('localStorage', fakeStorage());
    expect(readStored('missing')).toBeNull();
  });

  it('does not throw and reads null when the storage is blocked', () => {
    vi.stubGlobal('localStorage', blockedStorage);
    expect(() => writeStored('a', '1')).not.toThrow();
    expect(readStored('a')).toBeNull();
  });
});
