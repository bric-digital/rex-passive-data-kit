import { test, expect } from './fixtures';

// Two upload triggers can overlap (e.g. a config-apply notification firing
// refreshConfiguration while a scheduled upload is in flight). Overlapping
// uploads read the same untransmitted points and ship them twice, so the
// upload path must be serialized: a point enqueued once reaches the server
// exactly once no matter how many triggers fire.

// The point's date is unique to this test, so the server can be asked how many copies of it arrived.
const POINT_DATE_MS = 1777570300123
const POINT_TIMESTAMP = POINT_DATE_MS / 1000

const uploadTwiceAtOnce = (serviceWorker) => {
  return serviceWorker.evaluate(() => {
    return Promise.allSettled([
      self.rexPDKPlugin.uploadQueuedDataPoints(() => {}, [], 1000),
      self.rexPDKPlugin.uploadQueuedDataPoints(() => {}),
    ]).then(() => undefined)
  })
}

const countOnServer = async (request) => {
  const response = await request.get(`/data/points.json?timestamp=${POINT_TIMESTAMP}`)

  expect(response.ok()).toBeTruthy()

  return (await response.json()).count
}

test('concurrent upload calls transmit each point exactly once', async ({serviceWorker, request}) => {
  await serviceWorker.evaluate(async (dateMs) => {
    const send = (message) => new Promise((answered) => {
      self.rexCorePlugin.handleMessage(message, null, answered)
    })

    await send({ messageType: 'waitForConfiguration', timeoutMs: 10000 })
    await send({ messageType: 'persistEvent', name: 'rex-pdk-concurrent-test', source: 'rex-test-script', payload: { date: dateMs } })
  }, POINT_DATE_MS)

  const deadline = Date.now() + 20000

  while (await countOnServer(request) === 0 && Date.now() < deadline) {
    await uploadTwiceAtOnce(serviceWorker)
    await new Promise((resolve) => setTimeout(resolve, 250))
  }

  await uploadTwiceAtOnce(serviceWorker)
  await new Promise((resolve) => setTimeout(resolve, 1000))

  expect(await countOnServer(request)).toEqual(1)
})
