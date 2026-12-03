import { test, expect } from './fixtures';

test('Service worker single point transmission test', async ({serviceWorker}) => {
  return new Promise<void>((resolve) => {
    setTimeout(() => {
      serviceWorker.evaluate(async () => {
        return new Promise((testResolve) => {
          const doTest = () => {
            self.rexCorePlugin.handleMessage({
              'messageType': 'transmitSynchronousEvent',
              'event': {
                'name': 'rex-pdk-single-point-test',
                'source': 'rex-test-script'
              }
            }, this, (uploadResponse) => {
              testResolve(uploadResponse)
            })
          }

          self.setTimeout(() => {
            try {
              self.rexCorePlugin.handleMessage({
                'messageType': 'waitForConfiguration',
                'timeoutMs': 5000,
              }, this, (configuration) => {
                doTest()
              })
            } catch (err) {
              testResolve(`waitForConfiguration error: ${err}`)
            }
          }, 2000)
        })
      })
      .then((workerResponse) => {
        expect(workerResponse).toHaveLength(1)
        expect(workerResponse[0]).toMatchObject({ messageType: 'transmitSynchronousEvent', handler: 'rex-passive-data-kit', outcome: 'success' })
        expect(workerResponse[0].response['logged']).toEqual(true)
        expect(workerResponse[0].response['message']).toEqual('Data point added successfully.')
        expect(workerResponse[0].response['url']).toEqual('http://localhost:9090/data/add-point.json')

        resolve()
      })
    }, 1000)
  })
})
