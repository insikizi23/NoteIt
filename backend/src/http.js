export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization,Content-Type',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
}

export function respond(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json', ...CORS },
    body: body === undefined ? '' : JSON.stringify(body),
  }
}

export function errorBody(code, message, requestId) {
  return { error: { code, message, requestId } }
}

// CloudWatch Embedded Metric Format: one log line becomes a custom metric.
export function emitMetric(name) {
  console.log(
    JSON.stringify({
      _aws: {
        Timestamp: Date.now(),
        CloudWatchMetrics: [{ Namespace: 'NoteIt', Dimensions: [[]], Metrics: [{ Name: name, Unit: 'Count' }] }],
      },
      [name]: 1,
    }),
  )
}
