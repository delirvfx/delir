import { decodeProjectFile, encodeProjectFile } from '../io/projectFile'
import type { FromSaveWorker, ToSaveWorker } from './messages'
import { Replica } from './Replica'
import { serializeError } from './serializeError'

const replica = new Replica()

const post = (message: FromSaveWorker, transfer: Transferable[] = []) => postMessage(message, { transfer })

addEventListener('message', ({ data }: MessageEvent<ToSaveWorker>) => {
  if (replica.receive(data)) return

  const { requestId } = data
  try {
    if (data.type === 'encode') {
      // Edits after the request are not included, because messages are handled in order
      const bytes = encodeProjectFile(replica.document.toData(), data.options)
      post({ type: 'encoded', requestId, bytes }, [bytes.buffer])
    } else {
      post({ type: 'decoded', requestId, file: decodeProjectFile(data.bytes) })
    }
  } catch (e) {
    post({ type: 'error', requestId, error: serializeError(e) })
  }
})
