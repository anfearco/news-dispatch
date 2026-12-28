import { useId, useRef, type ReactNode, type RefObject } from 'react'
import { ArrowUpRight } from 'lucide-react'
import './article-dialog.css'

type ConfirmationDialogProps = {
  dialog: RefObject<HTMLDialogElement | null>
  title: string
  children: ReactNode
  confirmLabel: string
  href?: string
  onConfirm: () => void
  onClose?: () => void
}

export function ConfirmationDialog({
  dialog,
  title,
  children,
  confirmLabel,
  href,
  onConfirm,
  onClose,
}: ConfirmationDialogProps) {
  const id = useId()
  const cancel = useRef<HTMLButtonElement>(null)
  const confirm = useRef<HTMLAnchorElement | HTMLButtonElement>(null)

  function confirmAction() {
    dialog.current?.close()
    onConfirm()
  }

  return (
    <dialog
      ref={dialog}
      className="article-dialog"
      aria-labelledby={id + '-title'}
      aria-describedby={id + '-description'}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        if (event.shiftKey && event.target === cancel.current) {
          event.preventDefault()
          confirm.current?.focus()
        } else if (!event.shiftKey && event.target === confirm.current) {
          event.preventDefault()
          cancel.current?.focus()
        }
      }}
    >
      <h2 id={id + '-title'}>{title}</h2>
      <p id={id + '-description'}>{children}</p>
      <div className="article-dialog-actions">
        <button
          ref={cancel}
          type="button"
          onClick={() => dialog.current?.close()}
        >
          Cancel
        </button>
        {href ? (
          <a
            ref={(node) => {
              confirm.current = node
            }}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => {
              if (!event.defaultPrevented && !event.altKey) confirmAction()
            }}
            onAuxClick={(event) => {
              if (!event.defaultPrevented && event.button === 1) confirmAction()
            }}
          >
            {confirmLabel} <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ) : (
          <button
            ref={(node) => {
              confirm.current = node
            }}
            type="button"
            onClick={confirmAction}
          >
            {confirmLabel}
          </button>
        )}
      </div>
    </dialog>
  )
}
