import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getPlatformProxy } from 'wrangler'

const MIGRATIONS = join(process.cwd(), 'migrations')

// the real D1 and R2 running in memory, with the same migrations that go to production
export const openTestEnv = async () => {
  const proxy = await getPlatformProxy<Env>({ configPath: 'wrangler.jsonc', persist: false })

  const files = readdirSync(MIGRATIONS)
    .filter(name => name.endsWith('.sql'))
    .sort()

  for (const file of files) {
    const statements = readFileSync(join(MIGRATIONS, file), 'utf8').split('--> statement-breakpoint')

    for (const statement of statements) await proxy.env.DB.prepare(statement).run()
  }

  return proxy
}
