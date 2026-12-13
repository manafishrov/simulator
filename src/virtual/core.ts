import type { Config } from '@/stores/configTypes'
import { invoke as bench } from '../settings/thrusterTest'

// Only the local configuration and simulated bench implement desktop commands.
let persist: (payload: Config) => void
export function bindConfigWriter(write: typeof persist) {
  persist = write
}
export async function invoke<T = void>(
  command: string,
  args?: { payload: Config | number },
): Promise<T> {
  if (command === 'set_config' && args && typeof args.payload === 'object') {
    persist(args.payload)
  } else if (args && typeof args.payload === 'number') {
    await bench(command, { payload: args.payload })
  } else {
    throw Error('Unsupported simulator command ' + command)
  }
  return undefined as T
}
