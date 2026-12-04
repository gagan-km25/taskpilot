import { AlertIcon } from './icons'

interface Props {
  message: string
  onRetry: () => void
}

export default function ErrorBanner({ message, onRetry }: Props) {
  return (
    <div className="error-banner" role="alert">
      <AlertIcon />
      <div className="error-text">
        <strong>Something went wrong</strong>
        <span>{message}</span>
      </div>
      <button type="button" className="btn btn-small" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
