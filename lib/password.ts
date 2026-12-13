import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'

const KEY_LENGTH = 64
const COST = 16_384
const BLOCK_SIZE = 8
const PARALLELIZATION = 1
const MAXMEM = 64 * 1024 * 1024

function deriveKey(password: string, salt: Buffer, cost: number, blockSize: number, parallelization: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, KEY_LENGTH, { N: cost, r: blockSize, p: parallelization, maxmem: MAXMEM }, (error, key) => {
      if (error) reject(error)
      else resolve(key as Buffer)
    })
  })
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const key = await deriveKey(password, salt, COST, BLOCK_SIZE, PARALLELIZATION)
  return `scrypt$${COST}$${BLOCK_SIZE}$${PARALLELIZATION}$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifyPassword(password: string, storedHash: string) {
  const [algorithm, costText, blockSizeText, parallelizationText, saltText, keyText] = storedHash.split('$')
  if (
    algorithm !== 'scrypt'
    || !/^\d+$/.test(costText ?? '')
    || !/^\d+$/.test(blockSizeText ?? '')
    || !/^\d+$/.test(parallelizationText ?? '')
    || !/^[a-f0-9]{32}$/i.test(saltText ?? '')
    || !/^[a-f0-9]{128}$/i.test(keyText ?? '')
  ) return false

  const cost = Number(costText)
  const blockSize = Number(blockSizeText)
  const parallelization = Number(parallelizationText)
  if (cost < 16_384 || cost > 32_768 || blockSize !== BLOCK_SIZE || parallelization !== PARALLELIZATION) return false

  const expected = Buffer.from(keyText, 'hex')
  const actual = await deriveKey(password, Buffer.from(saltText, 'hex'), cost, blockSize, parallelization)
  return timingSafeEqual(actual, expected)
}
