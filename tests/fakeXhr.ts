/** XMLHttpRequest minimale su fetch, con lo stesso comportamento progressivo di React Native. */
export class FakeXhr {
  status = 0;
  responseText = '';
  onprogress?: () => void;
  onload?: () => void;
  onerror?: () => void;
  private url = '';
  private headers: Record<string, string> = {};
  private ctrl = new AbortController();
  open(_method: string, url: string) { this.url = url; }
  setRequestHeader(k: string, v: string) { this.headers[k] = v; }
  abort() { this.ctrl.abort(); }
  async send(body: string) {
    try {
      const res = await fetch(this.url, { method: 'POST', headers: this.headers, body, signal: this.ctrl.signal });
      this.status = res.status;
      const decoder = new TextDecoder();
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
        this.responseText += decoder.decode(chunk, { stream: true });
        this.onprogress?.();
      }
      this.onload?.();
    } catch {
      if (!this.ctrl.signal.aborted) this.onerror?.();
    }
  }
}
