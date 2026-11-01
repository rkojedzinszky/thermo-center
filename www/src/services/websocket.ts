const RECONNECT_DELAY = 1000

let ws: WebSocket | null = null
let stopped = false
let isConnected = false
// True once the socket has opened at least once in this session, so a later
// open can be reported as a reconnect.
let hasConnected = false

type WebSocketListener = {
  onConnected?: (reconnected: boolean) => void
  onUpdate?: (sensorId: number) => void
}

let listener: WebSocketListener | null = null

function getWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws/`
}

function notifyConnected(reconnected: boolean) {
  listener?.onConnected?.(reconnected)
}

function notifyUpdate(sensorId: number) {
  listener?.onUpdate?.(sensorId)
}

function connect() {
  if (stopped) return

  ws = new WebSocket(getWsUrl())

  ws.onopen = () => {
    isConnected = true
    // Notify subscriber of connection; only later opens are reconnects that
    // may have missed updates while the socket was down.
    notifyConnected(hasConnected)
    hasConnected = true
  }

  ws.onmessage = (event: MessageEvent) => {
    const raw = String(event.data).trim()
    const id = Number(raw)
    if (!isNaN(id) && id > 0) {
      notifyUpdate(id)
    }
  }

  ws.onclose = () => {
    isConnected = false
    if (!stopped) {
      setTimeout(connect, RECONNECT_DELAY)
    }
  }

  ws.onerror = () => {
    ws?.close()
  }
}

export function subscribeToWebSocket(newListener: WebSocketListener): () => void {
  listener = newListener
  // If already connected, notify immediately; from the subscriber's point of
  // view this is a first connection, not a reconnect.
  if (isConnected) {
    notifyConnected(false)
  }
  // Return unsubscribe function
  return () => {
    listener = null
  }
}

export function startWebSocket() {
  stopped = false
  connect()
}

export function stopWebSocket() {
  stopped = true
  isConnected = false
  hasConnected = false
  ws?.close()
  ws = null
}
