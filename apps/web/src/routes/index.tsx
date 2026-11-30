import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

const checkApi = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const origin = process.env.API_URL ?? 'http://127.0.0.1:3001'
    const url = new URL('/api/health', origin)
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) })

    if (!response.ok) return false

    const body: unknown = await response.json()
    return (
      typeof body === 'object' &&
      body !== null &&
      'status' in body &&
      body.status === 'ok'
    )
  } catch {
    return false
  }
})

export const Route = createFileRoute('/')({
  loader: () => checkApi(),
  component: Home,
})

function Home() {
  const apiOnline = Route.useLoaderData()

  return (
    <main>
      <h1>Spec Pilot</h1>
      <dl className="service">
        <dt>
          NestJS API
          <code>GET /api/health</code>
        </dt>
        <dd className={apiOnline ? 'online' : 'offline'}>
          {apiOnline ? 'Online' : 'Unavailable'}
        </dd>
      </dl>
    </main>
  )
}
