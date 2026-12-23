import type { ReadStats } from '../../../shared/api'

const shortDay = (day: string) => day.split('-').reverse().slice(0, 2).join('/')

export const ReadsSummary = ({ reads }: { reads: ReadStats }) => (
  <div>
    <h2 className="mb-6 font-mono text-xs text-muted">Leituras</h2>
    <dl className="mb-8 grid grid-cols-2 gap-6">
      <div>
        <dt className="text-sm text-muted">Total</dt>
        <dd className="text-5xl font-medium tracking-tight">{reads.total}</dd>
      </div>
      <div>
        <dt className="text-sm text-muted">Última leitura</dt>
        <dd className="text-xl">
          {reads.lastAt
            ? new Date(reads.lastAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
            : 'Ainda não leram'}
        </dd>
      </div>
    </dl>
    <h3 className="mb-3 font-mono text-xs text-muted">Últimos 7 dias</h3>
    <ul>
      {reads.days.map(({ day, total }) => (
        <li key={day} className="flex justify-between border-t border-line py-2 text-sm">
          <span className="text-muted">{shortDay(day)}</span>
          <span>{total}</span>
        </li>
      ))}
    </ul>
  </div>
)
