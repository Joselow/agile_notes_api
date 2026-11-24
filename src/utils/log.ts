type LogValue = string | number | boolean | null;

export function logEvent(fields: Record<string, LogValue>): void {
  console.log(JSON.stringify({ time: new Date().toISOString(), ...fields }));
}
