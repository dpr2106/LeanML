import { Command } from 'cmdk'
import {
  Database,
  Download,
  History,
  Play,
  SlidersHorizontal,
  Sparkles,
  Terminal
} from 'lucide-react'
import { useEffect, type JSX } from 'react'

export interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  simpleMode: boolean
  hasResult: boolean
  onNavigate: (view: 'train' | 'predict' | 'history') => void
  onToggleMode: () => void
  onLoadSample: () => void
  onExportMetrics: () => void
}

export function CommandPalette({
  open,
  onOpenChange,
  simpleMode,
  hasResult,
  onNavigate,
  onToggleMode,
  onLoadSample,
  onExportMetrics
}: CommandPaletteProps): JSX.Element | null {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onOpenChange(!open)
      } else if (event.key === 'Escape' && open) {
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  if (!open) {
    return null
  }

  const run = (fn: () => void): void => {
    fn()
    onOpenChange(false)
  }

  return (
    <div
      className="cmdk-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onOpenChange(false)
        }
      }}
    >
      <Command className="cmdk-dialog" label="LeanML Command Palette">
        <div className="cmdk-input-wrap">
          <Terminal size={14} className="cmdk-icon" />
          <Command.Input
            autoFocus
            placeholder="Type a command or jump to a view…"
            className="cmdk-input"
          />
          <kbd className="cmdk-kbd">Esc</kbd>
        </div>
        <Command.List className="cmdk-list">
          <Command.Empty className="cmdk-empty">No matching command.</Command.Empty>

          <Command.Group heading="Navigation" className="cmdk-group">
            <Command.Item className="cmdk-item" onSelect={() => run(() => onNavigate('train'))}>
              <Play size={14} />
              <span>Go to Train workbench</span>
            </Command.Item>
            <Command.Item className="cmdk-item" onSelect={() => run(() => onNavigate('predict'))}>
              <Database size={14} />
              <span>Go to Predict (inference)</span>
            </Command.Item>
            <Command.Item className="cmdk-item" onSelect={() => run(() => onNavigate('history'))}>
              <History size={14} />
              <span>Go to Run History</span>
            </Command.Item>
          </Command.Group>

          <Command.Group heading="Actions" className="cmdk-group">
            <Command.Item className="cmdk-item" onSelect={() => run(onToggleMode)}>
              {simpleMode ? <SlidersHorizontal size={14} /> : <Sparkles size={14} />}
              <span>
                {simpleMode ? 'Switch to Advanced Mode' : 'Switch to Guided Simple Mode'}
              </span>
            </Command.Item>
            <Command.Item className="cmdk-item" onSelect={() => run(onLoadSample)}>
              <Database size={14} />
              <span>Load built-in sample dataset (iris.csv)</span>
            </Command.Item>
            {hasResult && (
              <Command.Item className="cmdk-item" onSelect={() => run(onExportMetrics)}>
                <Download size={14} />
                <span>Export latest run metrics JSON</span>
              </Command.Item>
            )}
          </Command.Group>
        </Command.List>
      </Command>
    </div>
  )
}
