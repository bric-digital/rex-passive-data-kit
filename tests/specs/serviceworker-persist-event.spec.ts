import { test, expect } from './fixtures';

import { type REXPersistentEventMessage, DateString } from '@bric/rex-core/types'

// A page part sends persistEvent through chrome.runtime.sendMessage, which serializes the message,
// so `when` arrives as the ISO string DateString.toJSON produced, not as a DateString.
const persistFromPage = (serviceWorker, message) => {
  return serviceWorker.evaluate(async (message) => {
    await new Promise((ready) => self.setTimeout(ready, 1500))

    return new Promise((answered) => {
      self.rexPDKPlugin.handleMessage(message, null, answered)
    })
  }, message)
}

test('persistEvent with `when` as an ISO string, as a page sends it, is accepted', async ({serviceWorker}) => {
  const reply = await persistFromPage(serviceWorker, {
    messageType: 'persistEvent',
    name: 'rex-pdk-persist-test',
    source: 'test-identifier',
    when: '2026-12-03T02:00:00Z',
    payload: { value: 1 }
  })

  expect(reply).toEqual({ messageType: 'persistEvent', handler: 'rex-passive-data-kit', outcome: 'success' })
})

test('persistEvent without a name replies with an error instead of no reply', async ({serviceWorker}) => {
  const emptyReply = await persistFromPage(serviceWorker, {
    messageType: 'persistEvent',
    name: '',
    source: 'test-identifier',
    when: '2026-12-03T02:00:00Z',
    payload: {}
  })

  expect(emptyReply).toMatchObject({ messageType: 'persistEvent', handler: 'rex-passive-data-kit', outcome: 'error' })

  const reply = await persistFromPage(serviceWorker, {
    messageType: 'persistEvent',
    source: 'test-identifier',
    when: '2026-12-03T02:00:00Z',
    payload: {}
  })

  expect(reply).toMatchObject({ messageType: 'persistEvent', handler: 'rex-passive-data-kit', outcome: 'error' })
})
