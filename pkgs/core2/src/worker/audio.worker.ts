import './provideDocument'
import { AudioMixer } from '../audio/AudioMixer'
import type { FromAudioWorker, ToAudioWorker } from './messages'
import { Replica } from './Replica'
import { serializeError } from './serializeError'

const replica = new Replica()
const mixer = new AudioMixer(replica.evaluators)
/** Mix one by one, because readers decode continuously */
let lastMix: Promise<void> = Promise.resolve()

const post = (message: FromAudioWorker, transfer: Transferable[] = []) => postMessage(message, { transfer })

addEventListener('message', ({ data }: MessageEvent<ToAudioWorker>) => {
  if (replica.receive(data)) return

  const { requestId, compositionId, begin, length } = data
  lastMix = lastMix.then(async () => {
    try {
      const channels = await mixer.mix(compositionId, begin, length)
      post(
        { type: 'mixed', requestId, channels },
        channels.map(({ buffer }) => buffer),
      )
    } catch (e) {
      post({ type: 'error', requestId, error: serializeError(e) })
    }
  })
})
