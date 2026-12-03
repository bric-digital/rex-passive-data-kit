import { test, expect } from './fixtures';

// Two upload triggers can overlap (e.g. a config-apply notification firing
// refreshConfiguration while a scheduled upload is in flight). Overlapping
// uploads read the same untransmitted points and ship them twice, so the
// upload path must be serialized: a point enqueued once reaches the server
// exactly once no matter how many triggers fire.

// The point's date is unique to this test, so the server can be asked how many copies of it arrived.
const POINT_DATE_MS = 1777570300123

function countPointsByGenerator(results, generatorId) {
  let count = 0
  for (const result of results) {
    if (!Array.isArray(result)) continue
    for (const response of result) {
      if (response === null || typeof response !== 'object' || !Array.isArray(response.payload)) continue
      for (const dataPoint of response.payload) {
        if (dataPoint.generatorId === generatorId) count++
      }
    }
  }
  return count
}

test('concurrent upload calls transmit each point exactly once', async ({serviceWorker}) => {
  return new Promise<void>((resolve) => {
    setTimeout(() => {
      serviceWorker.evaluate(async () => {
        return new Promise((testResolve) => { 
          self.rexCorePlugin.handleMessage({
            messageType: 'waitForConfiguration',
            timeoutMs: 10000
          }, null, (responses) => {
            self.rexCorePlugin.handleMessage({
              messageType: 'persistEvent',
              name: 'rex-pdk-concurrent-test',
              payload: {
                foo: 'bar'
              }
            }, self, (persistResponse) => {
              self.setTimeout(() => {
                Promise.allSettled([
                  self.rexPDKPlugin.uploadQueuedDataPoints(() => {}, [], 1000),
                  self.rexPDKPlugin.uploadQueuedDataPoints(() => {}),
                ]).then((results) => {
                  self.setTimeout(() => { // Not a fan of this, but this seems to be affecting other tests.
                    testResolve(results)
                  }, 2500)
                })
              }, 1500)
            })
          })
        })
      }).then((results) => {
        const settled = results.map((result) => (result.status === 'fulfilled' ? result.value : `rejected: ${result.reason}`))

        expect(countPointsByGenerator(settled, 'rex-pdk-concurrent-test')).toEqual(1)

        resolve()
      })
    }, 2000)
  })
})
