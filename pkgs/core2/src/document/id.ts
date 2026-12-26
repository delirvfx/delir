import { nanoid } from 'nanoid'

const ID_LENGTH = 48

export const createId = (): string => nanoid(ID_LENGTH)
