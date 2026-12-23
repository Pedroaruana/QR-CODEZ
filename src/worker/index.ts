import { createApp } from './app'
import { deleteExpired } from './jobs/delete-expired'
import { describeError, log } from './log'

export default {
  fetch: createApp().fetch,

  // runs once a day, see the cron in wrangler.jsonc
  scheduled: (_event, env, context) => {
    context.waitUntil(
      deleteExpired(env).catch((error: unknown) => {
        log('error', 'delete_expired_failed', describeError(error))
        throw error
      }),
    )
  },
} satisfies ExportedHandler<Env>
