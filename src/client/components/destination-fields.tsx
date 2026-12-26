import { DESTINATIONS, type Destination } from '../../shared/codes'

const LABELS: Record<Destination, string> = {
  photo: 'A foto e o recado',
  link: 'Um link',
}

type DestinationFieldsProps = {
  destination: Destination
  link: string
  onDestination: (destination: Destination) => void
  onLink: (link: string) => void
}

export const DestinationFields = ({ destination, link, onDestination, onLink }: DestinationFieldsProps) => (
  <>
    <fieldset className="flex flex-col gap-3">
      <legend className="sr-only">Destino</legend>
      {DESTINATIONS.map(value => (
        <label key={value} className="flex cursor-pointer items-center gap-3">
          <input
            type="radio"
            name="destination"
            value={value}
            checked={destination === value}
            onChange={() => onDestination(value)}
            className="accent-accent"
          />
          {LABELS[value]}
        </label>
      ))}
    </fieldset>
    {destination === 'link' && (
      <label className="flex flex-col gap-2 text-sm text-muted">
        Link
        <input
          type="url"
          value={link}
          onChange={event => onLink(event.target.value)}
          placeholder="https://"
          className="border border-line bg-transparent p-3 text-base text-ink"
        />
      </label>
    )}
  </>
)
