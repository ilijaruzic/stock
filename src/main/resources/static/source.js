// Where the numbers come from: the Spring service, over its API and server-sent events, or, on the
// demo site that has no server, the same market and risk sums run in the page.

export async function connect() {
  if (document.documentElement.dataset.source === 'browser') {
    const { Browser } = await import('./browser/source.js');
    return new Browser();
  }
  return new Server();
}

class Server {
  stocks() {
    return get('/api/stocks');
  }

  news() {
    return get('/api/news');
  }

  risk(portfolio) {
    return get(`/api/risk?portfolio=${encodeURIComponent(portfolio)}`);
  }

  // on: { open, error, risk(report), shock(shock) }; returns a function that stops the stream
  follow(portfolio, on) {
    const stream = new EventSource(`/api/risk/stream?portfolio=${encodeURIComponent(portfolio)}`);
    stream.addEventListener('open', on.open);
    stream.addEventListener('error', on.error);
    stream.addEventListener('risk', (event) => on.risk(JSON.parse(event.data)));
    stream.addEventListener('shock', (event) => on.shock(JSON.parse(event.data)));
    return () => stream.close();
  }
}

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}
