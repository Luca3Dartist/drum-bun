const Sync = (() => {
  const KEY = "drumbun.sync";
  const FILE = "drum-bun-progress.json";
  const API = "https://api.github.com";
  const DELAY = 1500;

  const readConfig = () => {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "null");
      return data && data.token ? data : null;
    } catch (error) {
      return null;
    }
  };

  let config = readConfig();
  let status = config ? "idle" : "off";
  let message = "";
  let syncedAt = 0;
  let timer = 0;
  let pending = null;
  let sending = false;
  let listener = () => {};

  const writeConfig = () => {
    try {
      if (config) localStorage.setItem(KEY, JSON.stringify(config));
      else localStorage.removeItem(KEY);
    } catch (error) {
      return;
    }
  };

  const set = (next, text = "") => {
    status = next;
    message = text;
    listener();
  };

  const explain = (error) => {
    if (error.status === 401) return "GitHub rejected the token";
    if (error.status === 403 || error.status === 404) return "The token is not allowed to use Gists";
    return "Could not reach GitHub";
  };

  const call = async (path, options = {}) => {
    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${config.token}`
    };
    if (options.body) headers["Content-Type"] = "application/json";
    const response = await fetch(API + path, { ...options, headers, cache: "no-store" });
    if (!response.ok) {
      const error = new Error(`GitHub ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  };

  const findGist = async () => {
    const list = await call("/gists?per_page=100");
    const hit = list.find((gist) => gist.files && gist.files[FILE]);
    return hit ? hit.id : null;
  };

  const readRemote = async () => {
    if (!config.gistId) return null;
    const gist = await call(`/gists/${config.gistId}`);
    const file = gist.files && gist.files[FILE];
    if (!file || !file.content) return null;
    try {
      return JSON.parse(file.content);
    } catch (error) {
      return null;
    }
  };

  const writeRemote = async (data) => {
    const target = config;
    const files = { [FILE]: { content: JSON.stringify(data) } };
    if (target.gistId) {
      await call(`/gists/${target.gistId}`, { method: "PATCH", body: JSON.stringify({ files }) });
      return;
    }
    const gist = await call("/gists", {
      method: "POST",
      body: JSON.stringify({ description: "Drum Bun progress", public: false, files })
    });
    target.gistId = gist.id;
    if (config === target) writeConfig();
  };

  const done = () => {
    syncedAt = Date.now();
    set("idle");
  };

  const connect = async (token) => {
    config = { token: token.trim(), gistId: null };
    set("busy", "Connecting…");
    try {
      config.gistId = await findGist();
      const remote = await readRemote();
      writeConfig();
      done();
      return { ok: true, remote };
    } catch (error) {
      config = null;
      writeConfig();
      set("off", explain(error));
      return { ok: false, remote: null };
    }
  };

  const pull = async () => {
    if (!config) return { ok: false, remote: null };
    set("busy", "Checking for newer progress…");
    try {
      const remote = await readRemote();
      done();
      return { ok: true, remote };
    } catch (error) {
      set("error", explain(error));
      return { ok: false, remote: null };
    }
  };

  const flush = async () => {
    if (!config || !pending || sending) return;
    const data = pending;
    pending = null;
    sending = true;
    set("busy", "Saving…");
    let failed = false;
    try {
      await writeRemote(data);
    } catch (error) {
      failed = true;
      if (config) {
        if (!pending) pending = data;
        set("error", explain(error));
      }
    }
    sending = false;
    if (!config || failed) return;
    done();
    if (pending) flush();
  };

  const push = (data, now = false) => {
    if (!config) return;
    pending = data;
    clearTimeout(timer);
    if (now) flush();
    else timer = setTimeout(flush, DELAY);
  };

  const disconnect = () => {
    clearTimeout(timer);
    pending = null;
    config = null;
    writeConfig();
    set("off");
  };

  return {
    connect,
    pull,
    push,
    disconnect,
    enabled: () => Boolean(config),
    info: () => ({ status, message, syncedAt }),
    listen: (fn) => {
      listener = fn;
    }
  };
})();
