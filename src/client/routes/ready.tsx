import { useLocation, useNavigate } from 'react-router'
import { CodeReady } from '../components/create/code-ready'
import { CreateForm } from '../components/create/create-form'
import type { CreatedCode } from '../lib/codes/create'
import { usePageTitle } from '../lib/use-page-title'

export const Ready = () => {
  usePageTitle('Criar código')
  const navigate = useNavigate()
  // the result stays in the history entry, so coming back from the panel or the card does not lose the secret link
  const result = useLocation().state as CreatedCode | null

  if (result) return <CodeReady result={result} onRestart={() => void navigate('/codigo')} />

  return <CreateForm onCreated={state => void navigate('/codigo', { replace: true, state })} />
}
