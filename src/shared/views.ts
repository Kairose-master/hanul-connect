/** View types carried inside sync snapshots. */
export interface HermesApprovalView {
  id: string
  status: string
  title: string
  detail?: string
  approvalType?: string
  host?: string
  decisionOptions?: Array<'allow_once' | 'allow_session' | 'allow_always' | 'deny' | 'deny_always'>
  reason?: string
  raw?: unknown
}

export interface MuseMediaPartView {
  kind: 'image' | 'file'
  path: string
  name?: string
  imageId?: string
  mimeType?: string
}

export interface MuseToolCallView {
  id: string
  name: string
  toolType?: string
  status: 'running' | 'completed' | 'errored'
  summary?: string
}

