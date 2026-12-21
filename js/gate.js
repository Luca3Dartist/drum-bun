(() => {
  const KEY = "drumbun_open";
  const WORD = "luca";
  const gate = document.getElementById("gate");
  const input = document.getElementById("gate-input");

  const remembered = () => {
    try {
      if (document.cookie.split("; ").includes(`${KEY}=1`)) return true;
      return localStorage.getItem(KEY) === "1";
    } catch (error) {
      return false;
    }
  };

  const remember = () => {
    document.cookie = `${KEY}=1; max-age=31536000; path=/; SameSite=Lax`;
    try {
      localStorage.setItem(KEY, "1");
    } catch (error) {
      return;
    }
  };

  const open = () => {
    remember();
    document.body.dataset.gate = "open";
    gate.remove();
  };

  if (remembered()) {
    open();
    return;
  }

  const matches = () => input.value.trim().toLowerCase() === WORD;

  input.addEventListener("input", () => {
    if (matches()) open();
  });

  gate.addEventListener("submit", (event) => {
    event.preventDefault();
    if (matches()) {
      open();
      return;
    }
    input.value = "";
    gate.classList.remove("wrong");
    void gate.offsetWidth;
    gate.classList.add("wrong");
  });

  input.focus();
})();
